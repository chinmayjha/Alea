/**
 * ==========================================================================
 * ALEA — Fair Random Number, List Picker, Dice & Coin Generator (v1.0.1)
 * Zero-dependency CSPRNG & Verifiable Seed engine
 * ==========================================================================
 */

(() => {
  "use strict";

  // ------------------------------------------------------------------------
  // CONSTANTS & DEFAULTS
  // ------------------------------------------------------------------------
  const STORAGE_KEYS = {
    settings: "alea_settings_v1",
    state: "alea_state_v1",
    history: "alea_history_v1",
  };

  const SHARE_BASE_URL = "https://alea.chinmayjha.tech/";
  const MIN_BOUND = -1000000000;
  const MAX_BOUND = 1000000000;
  const MAX_NUM_COUNT = 100;
  const MAX_PICK_COUNT = 50;
  const MAX_DICE_QTY = 12;
  const MAX_COIN_QTY = 10;
  const MAX_HISTORY_ITEMS = 100;
  const MAX_PROOF_LIST_CHARS = 800;

  const DEFAULT_SETTINGS = {
    theme: "slate", // slate | chalk | oled
    accent: "#10b981",
    copySep: "comma", // comma | newline
    sound: true,
    vibration: true,
    animation: true,
  };

  const LIST_PRESETS = {
    yesno: ["Yes", "No"],
    rps: ["Rock", "Paper", "Scissors"],
    weekdays: [
      "Monday",
      "Tuesday",
      "Wednesday",
      "Thursday",
      "Friday",
      "Saturday",
      "Sunday",
    ],
    sample: [
      "Aarav",
      "Diya",
      "Kabir",
      "Meera",
      "Rohan",
      "Ananya",
      "Vihaan",
      "Sanya",
    ],
  };

  const ACTION_ICONS = {
    numbers:
      '<rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="8.5" cy="8.5" r="1.2" fill="currentColor"/><circle cx="15.5" cy="15.5" r="1.2" fill="currentColor"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/>',
    list: '<path d="M12 2l2.4 7.4H22l-6.2 4.5 2.4 7.4L12 16.8l-6.2 4.5 2.4-7.4L2 9.4h7.6z"/>',
    dice: '<polygon points="12 2 21 7 21 17 12 22 3 17 3 7 12 2"/><polyline points="3.3 7 12 12 20.7 7"/><line x1="12" y1="22" x2="12" y2="12"/>',
    coin: '<circle cx="12" cy="12" r="9"/><path d="M12 7v10"/><path d="M9.5 9.5h5"/>',
    copy: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>',
    trash:
      '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/></svg>',
  };

  // Classic D6 pip coordinates on a 64x64 viewBox
  const D6_PIPS = {
    1: [[32, 32]],
    2: [
      [20, 20],
      [44, 44],
    ],
    3: [
      [20, 20],
      [32, 32],
      [44, 44],
    ],
    4: [
      [20, 20],
      [44, 20],
      [20, 44],
      [44, 44],
    ],
    5: [
      [20, 20],
      [44, 20],
      [32, 32],
      [20, 44],
      [44, 44],
    ],
    6: [
      [20, 18],
      [44, 18],
      [20, 32],
      [44, 32],
      [20, 46],
      [44, 46],
    ],
  };

  // ------------------------------------------------------------------------
  // UTILITIES
  // ------------------------------------------------------------------------
  const $ = (id) => document.getElementById(id);

  function safeStorageGet(key, fallback = null) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function safeStorageSet(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch {
      return false;
    }
  }

  function clamp(num, min, max) {
    return Math.min(max, Math.max(min, num));
  }

  function parseStrictInt(raw, allowNegative = true) {
    const str = String(raw ?? "").trim();
    const pattern = allowNegative ? /^-?\d+$/ : /^\d+$/;
    if (!pattern.test(str)) return null;
    const val = Number(str);
    return Number.isSafeInteger(val) ? val : null;
  }

  function parseStoredInt(raw, fallback, min, max) {
    const num = Number(raw);
    if (!Number.isInteger(num)) return fallback;
    return clamp(num, min, max);
  }

  function hexToRgb(hex) {
    const clean = String(hex || "").replace("#", "");
    if (!/^[0-9a-fA-F]{6}$/.test(clean)) return { r: 16, g: 185, b: 129 };
    return {
      r: parseInt(clean.slice(0, 2), 16),
      g: parseInt(clean.slice(2, 4), 16),
      b: parseInt(clean.slice(4, 6), 16),
    };
  }

  function rgbToHex(r, g, b) {
    const toHex = (v) =>
      clamp(Math.round(v), 0, 255).toString(16).padStart(2, "0");
    return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
  }

  function getRelativeLuminance(r, g, b) {
    const linearize = (c) => {
      const s = c / 255;
      return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    };
    return (
      0.2126 * linearize(r) + 0.7152 * linearize(g) + 0.0722 * linearize(b)
    );
  }

  function getHoverAccent(hex) {
    const { r, g, b } = hexToRgb(hex);
    const lum = getRelativeLuminance(r, g, b);
    if (lum < 0.04) {
      return rgbToHex(
        r + (255 - r) * 0.2,
        g + (255 - g) * 0.2,
        b + (255 - b) * 0.2,
      );
    }
    return rgbToHex(r * 0.86, g * 0.86, b * 0.86);
  }

  function getContrastColor(hex) {
    const { r, g, b } = hexToRgb(hex);
    return getRelativeLuminance(r, g, b) > 0.179 ? "#090b0f" : "#ffffff";
  }

  function formatNumber(n) {
    return Number(n).toLocaleString();
  }

  function escapeCsvCell(value) {
    const str = String(value ?? "");
    return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
  }

  async function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch {}
    }
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.cssText = "position:fixed;left:-9999px;opacity:0;";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      return ok;
    } catch {
      return false;
    }
  }

  // ------------------------------------------------------------------------
  // CRYPTOGRAPHICALLY FAIR & VERIFIABLE SEED RANDOM ENGINE
  // ------------------------------------------------------------------------
  function cyrb128(str) {
    let h1 = 1779033703;
    let h2 = 3144134277;
    let h3 = 1013904242;
    let h4 = 2773480762;
    for (let i = 0; i < str.length; i++) {
      const k = str.charCodeAt(i);
      h1 = h2 ^ Math.imul(h1 ^ k, 597399067);
      h2 = h3 ^ Math.imul(h2 ^ k, 2869860233);
      h3 = h4 ^ Math.imul(h3 ^ k, 951274213);
      h4 = h1 ^ Math.imul(h4 ^ k, 2716044179);
    }
    h1 = Math.imul(h3 ^ (h1 >>> 18), 597399067);
    h2 = Math.imul(h4 ^ (h2 >>> 22), 2869860233);
    h3 = Math.imul(h1 ^ (h3 >>> 17), 951274213);
    h4 = Math.imul(h2 ^ (h4 >>> 19), 2716044179);
    return [
      (h1 ^ h2 ^ h3 ^ h4) >>> 0,
      (h2 ^ h1) >>> 0,
      (h3 ^ h1) >>> 0,
      (h4 ^ h1) >>> 0,
    ];
  }

  function createSfc32Uint32(a, b, c, d) {
    return () => {
      a |= 0;
      b |= 0;
      c |= 0;
      d |= 0;
      const t = (((a + b) | 0) + d) | 0;
      d = (d + 1) | 0;
      a = b ^ (b >>> 9);
      b = (c + (c << 3)) | 0;
      c = (c << 21) | (c >>> 11);
      c = (c + t) | 0;
      return t >>> 0;
    };
  }

  class RandomEngine {
    constructor() {
      this.buf = new Uint32Array(1);
    }

    createSource(seedString = "") {
      if (seedString) {
        const [a, b, c, d] = cyrb128(seedString);
        const nextUint32 = createSfc32Uint32(a, b, c, d);
        for (let i = 0; i < 12; i++) nextUint32();
        return { nextUint32, seeded: true };
      }

      const nextUint32 = () => {
        if (
          window.crypto &&
          typeof window.crypto.getRandomValues === "function"
        ) {
          window.crypto.getRandomValues(this.buf);
          return this.buf[0];
        }
        return Math.floor(Math.random() * 0x100000000) >>> 0;
      };
      return { nextUint32, seeded: false };
    }

    /**
     * Unbiased integer in [min, max] inclusive using 32-bit rejection sampling.
     * Supports ranges up to 2,000,000,001 with zero modulo bias.
     */
    intInRange(min, max, nextUint32) {
      const range = max - min + 1;
      if (range <= 1) return min;
      const limit = Math.floor(0x100000000 / range) * range;
      let x;
      do {
        x = nextUint32();
      } while (x >= limit);
      return min + (x % range);
    }

    /**
     * Draw `count` unique integers in [min, max] in O(count) time & memory.
     */
    uniqueIntsInRange(min, max, count, nextUint32) {
      const range = max - min + 1;
      if (count >= range) {
        const arr = [];
        for (let v = min; v <= max; v++) arr.push(v);
        return this.shuffle(arr, nextUint32);
      }

      if (range <= 500 && count > range / 2) {
        const pool = [];
        for (let v = min; v <= max; v++) pool.push(v);
        for (let i = 0; i < count; i++) {
          const j = this.intInRange(i, pool.length - 1, nextUint32);
          [pool[i], pool[j]] = [pool[j], pool[i]];
        }
        return pool.slice(0, count);
      }

      const seen = new Set();
      const out = [];
      while (out.length < count) {
        const val = this.intInRange(min, max, nextUint32);
        if (!seen.has(val)) {
          seen.add(val);
          out.push(val);
        }
      }
      return out;
    }

    /**
     * Unbiased Fisher-Yates shuffle returning a new array.
     */
    shuffle(items, nextUint32) {
      const arr = [...items];
      for (let i = arr.length - 1; i > 0; i--) {
        const j = this.intInRange(0, i, nextUint32);
        [arr[i], arr[j]] = [arr[j], arr[i]];
      }
      return arr;
    }

    generateSeedPhrase() {
      const alphabet = "abcdefghjkmnpqrstuvwxyz23456789";
      const { nextUint32 } = this.createSource("");
      let out = "alea-";
      for (let i = 0; i < 6; i++) {
        out += alphabet[this.intInRange(0, alphabet.length - 1, nextUint32)];
      }
      return out;
    }
  }

  // ------------------------------------------------------------------------
  // AUDIO ENGINE (Single Reused AudioContext — Zero Leaks)
  // ------------------------------------------------------------------------
  class SoundEngine {
    constructor() {
      this.ctx = null;
    }

    ensureContext() {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      if (!this.ctx) {
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    play(type, enabled) {
      if (!enabled) return;
      const ctx = this.ensureContext();
      if (!ctx) return;

      const now = ctx.currentTime;
      const tone = (freq, offset, dur, peak = 0.06, wave = "sine") => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = wave;
        osc.frequency.setValueAtTime(freq, now + offset);
        gain.gain.setValueAtTime(0.0001, now + offset);
        gain.gain.exponentialRampToValueAtTime(peak, now + offset + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + offset);
        osc.stop(now + offset + dur + 0.02);
      };

      switch (type) {
        case "number":
          tone(540, 0, 0.055, 0.05, "triangle");
          tone(760, 0.04, 0.075, 0.045, "sine");
          break;
        case "pick":
          tone(587.33, 0, 0.08, 0.055, "sine");
          tone(880, 0.06, 0.14, 0.06, "triangle");
          break;
        case "dice":
          tone(280, 0, 0.035, 0.05, "triangle");
          tone(360, 0.045, 0.04, 0.045, "triangle");
          tone(490, 0.09, 0.06, 0.05, "sine");
          break;
        case "coin":
          tone(1320, 0, 0.12, 0.05, "sine");
          tone(1760, 0.05, 0.22, 0.045, "sine");
          break;
        default:
          break;
      }
    }
  }

  // ------------------------------------------------------------------------
  // OVERLAY MANAGER (Drawers & Modals with Focus Trap & Restoration)
  // ------------------------------------------------------------------------
  class OverlayManager {
    constructor(backdrop) {
      this.backdrop = backdrop;
      this.activeEl = null;
      this.triggerEl = null;

      this.backdrop?.addEventListener("click", () => this.close());
      document.querySelectorAll("[data-close-overlay]").forEach((btn) => {
        btn.addEventListener("click", () => this.close());
      });

      document.addEventListener("keydown", (e) => {
        if (!this.activeEl) return;
        if (e.key === "Escape") {
          e.preventDefault();
          this.close();
          return;
        }
        if (e.key === "Tab") {
          this.trapFocus(e);
        }
      });
    }

    open(el, trigger = document.activeElement) {
      if (!el) return;
      if (this.activeEl && this.activeEl !== el) {
        this.close(false);
      }
      this.activeEl = el;
      this.triggerEl = trigger instanceof HTMLElement ? trigger : null;

      this.backdrop?.classList.add("is-open");
      this.backdrop?.setAttribute("aria-hidden", "false");
      el.classList.add("is-open");
      el.setAttribute("aria-hidden", "false");
      document.body.classList.add("scroll-locked");

      requestAnimationFrame(() => {
        const focusable = this.getFocusable(el);
        (focusable[0] || el).focus({ preventScroll: true });
      });
    }

    close(restoreFocus = true) {
      if (!this.activeEl) return;
      this.activeEl.classList.remove("is-open");
      this.activeEl.setAttribute("aria-hidden", "true");
      this.backdrop?.classList.remove("is-open");
      this.backdrop?.setAttribute("aria-hidden", "true");
      document.body.classList.remove("scroll-locked");

      const prevTrigger = this.triggerEl;
      this.activeEl = null;
      this.triggerEl = null;

      if (restoreFocus && prevTrigger && prevTrigger.isConnected) {
        prevTrigger.focus({ preventScroll: true });
      }
    }

    isOpen(el = null) {
      return el ? this.activeEl === el : Boolean(this.activeEl);
    }

    getFocusable(root) {
      return Array.from(
        root.querySelectorAll(
          'a[href], button:not([disabled]), input:not([disabled]):not([hidden]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((node) => node.offsetParent !== null);
    }

    trapFocus(e) {
      const focusable = this.getFocusable(this.activeEl);
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  }

  // ------------------------------------------------------------------------
  // MAIN APPLICATION CONTROLLER
  // ------------------------------------------------------------------------
  class AleaApp {
    constructor() {
      this.settings = {
        ...DEFAULT_SETTINGS,
        ...(safeStorageGet(STORAGE_KEYS.settings) || {}),
      };
      this.history = Array.isArray(safeStorageGet(STORAGE_KEYS.history))
        ? safeStorageGet(STORAGE_KEYS.history)
        : [];

      this.mode = "numbers"; // numbers | list | dice
      this.lastCopyItems = null;
      this.lastCopyCustom = "";
      this.deferredInstallPrompt = null;
      this.eliminatedIndices = new Set();

      this.state = {
        numbers: {
          min: 1,
          max: 100,
          count: 1,
          noDuplicates: false,
          sort: "drawn", // drawn | asc | desc
        },
        list: {
          rawText: "",
          pickCount: 1,
          removePicked: false,
          teamsCount: 2,
        },
        dice: {
          subMode: "dice", // dice | coin
          sides: 6,
          qty: 1,
          coinTally: { heads: 0, tails: 0 },
        },
        seed: {
          enabled: false,
          value: "",
        },
      };

      this.rng = new RandomEngine();
      this.sound = new SoundEngine();

      this.cacheDom();
      this.overlays = new OverlayManager(this.dom.backdrop);

      this.restoreState();
      const hydratedFromProof = this.hydrateFromHash();
      this.applySettings();
      this.syncInputsFromState();
      this.bindEvents();
      this.setupPwa();
      this.renderModeUI();
      this.renderHistory();

      if (hydratedFromProof) {
        this.runPrimaryAction(false);
        this.toast("Verifiable seed loaded from link.");
      }
    }

    // ----------------------------------------------------------------------
    // DOM CACHE
    // ----------------------------------------------------------------------
    cacheDom() {
      this.dom = {
        root: document.documentElement,
        themeColorMeta: $("themeColorMeta"),
        brandHome: $("brandHome"),
        installAppBtn: $("installAppBtn"),

        // Header
        modeTabs: Array.from(document.querySelectorAll(".mode-tab")),
        historyBtn: $("historyBtn"),
        historyBadge: $("historyBadge"),
        settingsBtn: $("settingsBtn"),

        // Result Stage
        fairnessPill: $("fairnessPill"),
        fairnessText: $("fairnessText"),
        stageLabel: $("stageLabel"),
        copyProofBtn: $("copyProofBtn"),
        copyResultTopBtn: $("copyResultTopBtn"),
        stageViewport: $("stageViewport"),
        stageMeta: $("stageMeta"),
        primaryActionBtn: $("primaryActionBtn"),
        primaryActionIcon: $("primaryActionIcon"),
        primaryActionLabel: $("primaryActionLabel"),
        copyResultBtn: $("copyResultBtn"),

        // Numbers Panel
        numbersPanel: $("numbersPanel"),
        rangeBtns: Array.from(document.querySelectorAll("[data-range]")),
        numMin: $("numMin"),
        numMax: $("numMax"),
        numCount: $("numCount"),
        numbersError: $("numbersError"),
        noDuplicatesToggle: $("noDuplicatesToggle"),
        sortBtns: Array.from(document.querySelectorAll("[data-sort]")),

        // List Panel
        listPanel: $("listPanel"),
        listPresetBtns: Array.from(
          document.querySelectorAll("[data-list-preset]"),
        ),
        clearListBtn: $("clearListBtn"),
        listCountBadge: $("listCountBadge"),
        listInput: $("listInput"),
        poolBar: $("poolBar"),
        poolStatusText: $("poolStatusText"),
        restorePoolBtn: $("restorePoolBtn"),
        listError: $("listError"),
        pickCount: $("pickCount"),
        removePickedToggle: $("removePickedToggle"),
        shuffleListBtn: $("shuffleListBtn"),
        teamsDecBtn: $("teamsDecBtn"),
        teamsCountVal: $("teamsCountVal"),
        teamsIncBtn: $("teamsIncBtn"),
        splitTeamsBtn: $("splitTeamsBtn"),

        // Dice & Coin Panel
        dicePanel: $("dicePanel"),
        chanceSubBtns: Array.from(
          document.querySelectorAll("[data-chance-sub]"),
        ),
        chanceQtyLabel: $("chanceQtyLabel"),
        chanceDecBtn: $("chanceDecBtn"),
        chanceCountVal: $("chanceCountVal"),
        chanceIncBtn: $("chanceIncBtn"),
        diceSidesRow: $("diceSidesRow"),
        dieSideBtns: Array.from(document.querySelectorAll("[data-die-sides]")),
        coinToolsRow: $("coinToolsRow"),
        coinSessionSummary: $("coinSessionSummary"),
        resetCoinTallyBtn: $("resetCoinTallyBtn"),

        // Seed Strip
        seedModeToggle: $("seedModeToggle"),
        seedHint: $("seedHint"),
        seedControls: $("seedControls"),
        seedInput: $("seedInput"),
        randomSeedBtn: $("randomSeedBtn"),
        copySeedLinkBtn: $("copySeedLinkBtn"),

        // Footer & Overlays
        shortcutsBtn: $("shortcutsBtn"),
        shareBtn: $("shareBtn"),
        aboutBtn: $("aboutBtn"),
        backdrop: $("backdrop"),
        settingsDrawer: $("settingsDrawer"),
        historyDrawer: $("historyDrawer"),
        shortcutsModal: $("shortcutsModal"),
        shareModal: $("shareModal"),
        aboutModal: $("aboutModal"),

        // Settings Controls
        themeBtns: Array.from(document.querySelectorAll("[data-theme-option]")),
        accentBtns: Array.from(document.querySelectorAll("[data-accent]")),
        accentPicker: $("accentPicker"),
        copySepBtns: Array.from(document.querySelectorAll("[data-copy-sep]")),
        soundToggle: $("soundToggle"),
        vibrationToggle: $("vibrationToggle"),
        animationToggle: $("animationToggle"),
        resetSettingsBtn: $("resetSettingsBtn"),

        // History Controls
        historyTotalRolls: $("historyTotalRolls"),
        historyTodayRolls: $("historyTodayRolls"),
        historyList: $("historyList"),
        historyEmpty: $("historyEmpty"),
        exportHistoryBtn: $("exportHistoryBtn"),
        clearHistoryBtn: $("clearHistoryBtn"),

        // Share Controls
        shareUrlInput: $("shareUrlInput"),
        copyShareUrlBtn: $("copyShareUrlBtn"),
        socialBtns: Array.from(
          document.querySelectorAll(".social-btn[data-platform]"),
        ),

        // Regions
        toastRegion: $("toastRegion"),
        srAnnouncer: $("srAnnouncer"),
      };
    }

    // ----------------------------------------------------------------------
    // SETTINGS & THEME
    // ----------------------------------------------------------------------
    applySettings() {
      const s = this.settings;
      const root = this.dom.root;

      root.setAttribute("data-theme", s.theme);
      const themeHex =
        s.theme === "chalk"
          ? "#f6f6f3"
          : s.theme === "oled"
            ? "#000000"
            : "#090b0f";
      this.dom.themeColorMeta?.setAttribute("content", themeHex);

      const { r, g, b } = hexToRgb(s.accent);
      root.style.setProperty("--accent", s.accent);
      root.style.setProperty("--accent-hover", getHoverAccent(s.accent));
      root.style.setProperty("--accent-soft", `rgba(${r}, ${g}, ${b}, 0.14)`);
      root.style.setProperty("--accent-border", `rgba(${r}, ${g}, ${b}, 0.36)`);
      root.style.setProperty("--accent-contrast", getContrastColor(s.accent));

      this.dom.themeBtns.forEach((btn) => {
        btn.classList.toggle("is-active", btn.dataset.themeOption === s.theme);
      });

      this.dom.accentBtns.forEach((btn) => {
        btn.classList.toggle(
          "is-active",
          btn.dataset.accent.toLowerCase() === s.accent.toLowerCase(),
        );
      });
      if (this.dom.accentPicker) this.dom.accentPicker.value = s.accent;

      this.dom.copySepBtns.forEach((btn) => {
        btn.classList.toggle("is-active", btn.dataset.copySep === s.copySep);
      });

      if (this.dom.soundToggle) this.dom.soundToggle.checked = s.sound;
      if (this.dom.vibrationToggle)
        this.dom.vibrationToggle.checked = s.vibration;
      if (this.dom.animationToggle)
        this.dom.animationToggle.checked = s.animation;

      safeStorageSet(STORAGE_KEYS.settings, this.settings);
    }

    // ----------------------------------------------------------------------
    // STATE PERSISTENCE & VERIFIABLE HASH HYDRATION
    // ----------------------------------------------------------------------
    persistState() {
      safeStorageSet(STORAGE_KEYS.state, {
        mode: this.mode,
        numbers: this.state.numbers,
        list: this.state.list,
        dice: this.state.dice,
        seed: this.state.seed,
      });
    }

    restoreState() {
      const saved = safeStorageGet(STORAGE_KEYS.state);
      if (!saved) return;

      if (["numbers", "list", "dice"].includes(saved.mode)) {
        this.mode = saved.mode;
      }

      if (saved.numbers) {
        const n = saved.numbers;
        this.state.numbers = {
          min: parseStoredInt(n.min, 1, MIN_BOUND, MAX_BOUND),
          max: parseStoredInt(n.max, 100, MIN_BOUND, MAX_BOUND),
          count: parseStoredInt(n.count, 1, 1, MAX_NUM_COUNT),
          noDuplicates: Boolean(n.noDuplicates),
          sort: ["drawn", "asc", "desc"].includes(n.sort) ? n.sort : "drawn",
        };
      }

      if (saved.list) {
        const l = saved.list;
        this.state.list = {
          rawText: typeof l.rawText === "string" ? l.rawText : "",
          pickCount: parseStoredInt(l.pickCount, 1, 1, MAX_PICK_COUNT),
          removePicked: Boolean(l.removePicked),
          teamsCount: parseStoredInt(l.teamsCount, 2, 2, 8),
        };
      }

      if (saved.dice) {
        const d = saved.dice;
        const subMode = d.subMode === "coin" ? "coin" : "dice";
        const maxQty = subMode === "coin" ? MAX_COIN_QTY : MAX_DICE_QTY;
        const validSides = [4, 6, 8, 10, 12, 20, 100];
        this.state.dice = {
          subMode,
          sides: validSides.includes(Number(d.sides)) ? Number(d.sides) : 6,
          qty: parseStoredInt(d.qty, 1, 1, maxQty),
          coinTally: {
            heads: parseStoredInt(d.coinTally?.heads, 0, 0, 10000000),
            tails: parseStoredInt(d.coinTally?.tails, 0, 0, 10000000),
          },
        };
      }

      if (saved.seed) {
        this.state.seed = {
          enabled: Boolean(saved.seed.enabled),
          value:
            typeof saved.seed.value === "string"
              ? saved.seed.value.slice(0, 64)
              : "",
        };
      }
    }

    hydrateFromHash() {
      const rawHash = window.location.hash.replace(/^#/, "");
      if (!rawHash) return false;

      const [modePart, queryPart] = rawHash.split("?");
      const normalized = modePart.toLowerCase();
      if (["numbers", "list", "dice"].includes(normalized)) {
        this.mode = normalized;
      }

      if (!queryPart) return false;
      const params = new URLSearchParams(queryPart);
      const seed = (params.get("seed") || "").trim().slice(0, 64);

      if (this.mode === "numbers") {
        if (params.has("min")) {
          const v = parseStrictInt(params.get("min"), true);
          if (v !== null)
            this.state.numbers.min = clamp(v, MIN_BOUND, MAX_BOUND);
        }
        if (params.has("max")) {
          const v = parseStrictInt(params.get("max"), true);
          if (v !== null)
            this.state.numbers.max = clamp(v, MIN_BOUND, MAX_BOUND);
        }
        if (params.has("count")) {
          const v = parseStrictInt(params.get("count"), false);
          if (v !== null) this.state.numbers.count = clamp(v, 1, MAX_NUM_COUNT);
        }
        if (params.has("nodup")) {
          this.state.numbers.noDuplicates = params.get("nodup") === "1";
        }
        if (
          params.has("sort") &&
          ["drawn", "asc", "desc"].includes(params.get("sort"))
        ) {
          this.state.numbers.sort = params.get("sort");
        }
      } else if (this.mode === "list") {
        if (params.has("pick")) {
          const v = parseStrictInt(params.get("pick"), false);
          if (v !== null)
            this.state.list.pickCount = clamp(v, 1, MAX_PICK_COUNT);
        }
        if (params.has("items")) {
          this.state.list.rawText = params.get("items").slice(0, 2000);
          this.eliminatedIndices.clear();
        }
      } else if (this.mode === "dice") {
        const sub = params.get("sub") === "coin" ? "coin" : "dice";
        this.state.dice.subMode = sub;
        const maxQty = sub === "coin" ? MAX_COIN_QTY : MAX_DICE_QTY;
        if (params.has("qty")) {
          const v = parseStrictInt(params.get("qty"), false);
          if (v !== null) this.state.dice.qty = clamp(v, 1, maxQty);
        }
        if (params.has("sides")) {
          const s = Number(params.get("sides"));
          if ([4, 6, 8, 10, 12, 20, 100].includes(s)) this.state.dice.sides = s;
        }
      }

      if (seed) {
        this.state.seed.enabled = true;
        this.state.seed.value = seed;
        return true;
      }
      return false;
    }

    buildProofUrlDetails() {
      const seed = this.state.seed.value.trim();
      if (!this.state.seed.enabled || !seed) {
        return { url: `${SHARE_BASE_URL}#${this.mode}`, itemsOmitted: false };
      }

      const params = new URLSearchParams();
      let itemsOmitted = false;

      if (this.mode === "numbers") {
        params.set("min", String(this.state.numbers.min));
        params.set("max", String(this.state.numbers.max));
        params.set("count", String(this.state.numbers.count));
        if (this.state.numbers.noDuplicates) params.set("nodup", "1");
        if (this.state.numbers.sort !== "drawn")
          params.set("sort", this.state.numbers.sort);
      } else if (this.mode === "list") {
        params.set("pick", String(this.state.list.pickCount));
        const items = this.parseListItems();
        const joined = items.join("\n");
        if (joined.length > 0 && joined.length <= MAX_PROOF_LIST_CHARS) {
          params.set("items", joined);
        } else if (joined.length > MAX_PROOF_LIST_CHARS) {
          itemsOmitted = true;
        }
      } else if (this.mode === "dice") {
        params.set("sub", this.state.dice.subMode);
        params.set("qty", String(this.state.dice.qty));
        if (this.state.dice.subMode === "dice") {
          params.set("sides", String(this.state.dice.sides));
        }
      }

      params.set("seed", seed);
      return {
        url: `${SHARE_BASE_URL}#${this.mode}?${params.toString()}`,
        itemsOmitted,
      };
    }

    syncInputsFromState() {
      const n = this.state.numbers;
      if (this.dom.numMin) this.dom.numMin.value = String(n.min);
      if (this.dom.numMax) this.dom.numMax.value = String(n.max);
      if (this.dom.numCount) this.dom.numCount.value = String(n.count);
      if (this.dom.noDuplicatesToggle)
        this.dom.noDuplicatesToggle.checked = n.noDuplicates;

      const l = this.state.list;
      if (this.dom.listInput) this.dom.listInput.value = l.rawText;
      if (this.dom.pickCount) this.dom.pickCount.value = String(l.pickCount);
      if (this.dom.removePickedToggle)
        this.dom.removePickedToggle.checked = l.removePicked;
      if (this.dom.teamsCountVal)
        this.dom.teamsCountVal.textContent = String(l.teamsCount);

      const sd = this.state.seed;
      if (this.dom.seedModeToggle) this.dom.seedModeToggle.checked = sd.enabled;
      if (this.dom.seedInput) this.dom.seedInput.value = sd.value;
    }

    // ----------------------------------------------------------------------
    // COPY PAYLOAD HELPERS
    // ----------------------------------------------------------------------
    clearCurrentResult() {
      this.lastCopyItems = null;
      this.lastCopyCustom = "";
    }

    getCurrentCopyText() {
      if (Array.isArray(this.lastCopyItems) && this.lastCopyItems.length > 0) {
        const sep = this.settings.copySep === "newline" ? "\n" : ", ";
        return this.lastCopyItems.join(sep);
      }
      return this.lastCopyCustom || "";
    }

    // ----------------------------------------------------------------------
    // MODE & UI SYNCHRONIZATION
    // ----------------------------------------------------------------------
    setMode(newMode, updateHash = true) {
      if (!["numbers", "list", "dice"].includes(newMode)) return;
      this.mode = newMode;
      this.clearCurrentResult();

      if (updateHash) {
        try {
          history.replaceState(null, "", `#${newMode}`);
        } catch {
          window.location.hash = newMode;
        }
      }

      this.renderModeUI();
      this.renderPlaceholder();
      this.persistState();
    }

    renderModeUI() {
      this.dom.root.setAttribute("data-mode", this.mode);

      this.dom.modeTabs.forEach((tab) => {
        tab.setAttribute(
          "aria-selected",
          String(tab.dataset.mode === this.mode),
        );
      });

      if (this.dom.numbersPanel)
        this.dom.numbersPanel.hidden = this.mode !== "numbers";
      if (this.dom.listPanel) this.dom.listPanel.hidden = this.mode !== "list";
      if (this.dom.dicePanel) this.dom.dicePanel.hidden = this.mode !== "dice";

      if (this.mode === "numbers") {
        this.dom.primaryActionLabel.textContent =
          this.state.numbers.count > 1
            ? `Generate ${this.state.numbers.count}`
            : "Generate";
        this.dom.primaryActionIcon.innerHTML = ACTION_ICONS.numbers;
      } else if (this.mode === "list") {
        this.dom.primaryActionLabel.textContent =
          this.state.list.pickCount > 1
            ? `Pick ${this.state.list.pickCount}`
            : "Pick Winner";
        this.dom.primaryActionIcon.innerHTML = ACTION_ICONS.list;
      } else {
        const isCoin = this.state.dice.subMode === "coin";
        const qty = this.state.dice.qty;
        this.dom.primaryActionLabel.textContent = isCoin
          ? qty > 1
            ? `Flip ${qty} Coins`
            : "Flip Coin"
          : `Roll ${qty}D${this.state.dice.sides}`;
        this.dom.primaryActionIcon.innerHTML = isCoin
          ? ACTION_ICONS.coin
          : ACTION_ICONS.dice;
      }

      this.syncNumbersControlsUI();
      this.syncListControlsUI();
      this.syncDiceControlsUI();
      this.syncSeedUI();
      this.syncStageHeader();
      this.syncCopyButtons();
    }

    syncNumbersControlsUI() {
      const n = this.state.numbers;
      this.dom.rangeBtns.forEach((btn) => {
        const [rMin, rMax] = btn.dataset.range.split(",").map(Number);
        btn.classList.toggle("is-active", rMin === n.min && rMax === n.max);
      });
      this.dom.sortBtns.forEach((btn) => {
        btn.classList.toggle("is-active", btn.dataset.sort === n.sort);
      });
    }

    parseListItems() {
      const raw = this.state.list.rawText || "";
      const lines = raw
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean);
      if (lines.length === 1 && lines[0].includes(",")) {
        return lines[0]
          .split(",")
          .map((item) => item.trim())
          .filter(Boolean);
      }
      return lines;
    }

    getRemainingListEntries() {
      const all = this.parseListItems();
      return all
        .map((text, index) => ({ text, index }))
        .filter((entry) => !this.eliminatedIndices.has(entry.index));
    }

    syncListControlsUI() {
      const all = this.parseListItems();
      const remaining = this.getRemainingListEntries();
      const eliminatedCount = all.length - remaining.length;

      if (this.dom.listCountBadge) {
        this.dom.listCountBadge.textContent = String(all.length);
      }

      if (this.dom.poolBar) {
        const showPool = this.state.list.removePicked && eliminatedCount > 0;
        this.dom.poolBar.hidden = !showPool;
        if (showPool && this.dom.poolStatusText) {
          this.dom.poolStatusText.textContent = `${eliminatedCount} picked · ${remaining.length} remaining`;
        }
      }

      const tc = this.state.list.teamsCount;
      if (this.dom.teamsCountVal)
        this.dom.teamsCountVal.textContent = String(tc);
      if (this.dom.teamsDecBtn) this.dom.teamsDecBtn.disabled = tc <= 2;
      if (this.dom.teamsIncBtn) this.dom.teamsIncBtn.disabled = tc >= 8;
    }

    syncDiceControlsUI() {
      const d = this.state.dice;
      const isCoin = d.subMode === "coin";
      const maxQty = isCoin ? MAX_COIN_QTY : MAX_DICE_QTY;
      d.qty = clamp(d.qty, 1, maxQty);

      this.dom.chanceSubBtns.forEach((btn) => {
        btn.classList.toggle("is-active", btn.dataset.chanceSub === d.subMode);
      });

      if (this.dom.chanceQtyLabel) {
        this.dom.chanceQtyLabel.textContent = isCoin ? "Coins" : "Dice";
      }
      if (this.dom.chanceCountVal)
        this.dom.chanceCountVal.textContent = String(d.qty);
      if (this.dom.chanceDecBtn) this.dom.chanceDecBtn.disabled = d.qty <= 1;
      if (this.dom.chanceIncBtn)
        this.dom.chanceIncBtn.disabled = d.qty >= maxQty;

      if (this.dom.diceSidesRow) this.dom.diceSidesRow.hidden = isCoin;
      if (this.dom.coinToolsRow) this.dom.coinToolsRow.hidden = !isCoin;

      this.dom.dieSideBtns.forEach((btn) => {
        btn.classList.toggle(
          "is-active",
          Number(btn.dataset.dieSides) === d.sides,
        );
      });

      const totalFlips = d.coinTally.heads + d.coinTally.tails;
      if (this.dom.coinSessionSummary) {
        this.dom.coinSessionSummary.textContent =
          totalFlips > 0
            ? `Session tally: ${totalFlips} flip${totalFlips === 1 ? "" : "s"} (${d.coinTally.heads}H · ${d.coinTally.tails}T)`
            : "Session tally: 0 flips";
      }
    }

    syncSeedUI() {
      const seeded = this.state.seed.enabled;
      const seedVal = this.state.seed.value.trim();

      if (this.dom.seedControls) this.dom.seedControls.hidden = !seeded;
      if (this.dom.seedHint) {
        this.dom.seedHint.textContent = seeded
          ? seedVal
            ? `Deterministic · "${seedVal}"`
            : "Enter a seed phrase"
          : "Web Crypto CSPRNG active";
      }

      if (this.dom.fairnessPill) {
        this.dom.fairnessPill.classList.toggle("is-seeded", seeded);
        this.dom.fairnessPill.title = seeded
          ? "Deterministic sfc32 PRNG — identical seed reproduces the exact same draw"
          : "Uses browser Web Crypto API with unbiased rejection sampling";
      }
      if (this.dom.fairnessText) {
        this.dom.fairnessText.textContent = seeded ? "Seeded" : "CSPRNG";
      }
      if (this.dom.copyProofBtn) {
        this.dom.copyProofBtn.hidden = !(seeded && seedVal);
      }
    }

    syncStageHeader() {
      if (!this.dom.stageLabel) return;
      if (this.mode === "numbers") {
        const n = this.state.numbers;
        this.dom.stageLabel.textContent = `Range ${formatNumber(n.min)} – ${formatNumber(n.max)}`;
      } else if (this.mode === "list") {
        const rem = this.getRemainingListEntries().length;
        this.dom.stageLabel.textContent =
          rem > 0
            ? `${rem} item${rem === 1 ? "" : "s"} in pool`
            : "Paste items below";
      } else {
        const d = this.state.dice;
        this.dom.stageLabel.textContent =
          d.subMode === "coin"
            ? `${d.qty} Fair Coin${d.qty > 1 ? "s" : ""}`
            : `${d.qty} × D${d.sides}`;
      }
    }

    syncCopyButtons() {
      const hasResult = Boolean(this.getCurrentCopyText());
      if (this.dom.copyResultBtn) this.dom.copyResultBtn.disabled = !hasResult;
      if (this.dom.copyResultTopBtn)
        this.dom.copyResultTopBtn.disabled = !hasResult;
    }

    renderPlaceholder() {
      if (!this.dom.stageViewport) return;
      this.dom.stageMeta.hidden = true;
      this.dom.stageMeta.innerHTML = "";

      const subMap = {
        numbers: "Press Generate or hit Space for an unbiased draw.",
        list: "Add items below, then pick winners, shuffle, or split into teams.",
        dice:
          this.state.dice.subMode === "coin"
            ? "Press Flip Coin or hit Space for a 50/50 cryptographic toss."
            : "Press Roll or hit Space for an unbiased tabletop roll.",
      };

      this.dom.stageViewport.innerHTML = `
        <div class="result-placeholder">
          <div class="result-placeholder-title">Ready to draw</div>
          <p class="result-placeholder-sub">${subMap[this.mode]}</p>
        </div>
      `;
    }

    triggerStageAnimation() {
      if (!this.settings.animation || !this.dom.stageViewport) return;
      this.dom.stageViewport.classList.remove("is-animating");
      void this.dom.stageViewport.offsetWidth;
      this.dom.stageViewport.classList.add("is-animating");
    }

    getActiveSeedOrEmpty() {
      if (!this.state.seed.enabled) return "";
      let seed = this.state.seed.value.trim();
      if (!seed) {
        seed = this.rng.generateSeedPhrase();
        this.state.seed.value = seed;
        if (this.dom.seedInput) this.dom.seedInput.value = seed;
        this.syncSeedUI();
      }
      return seed;
    }

    // ----------------------------------------------------------------------
    // CORE GENERATORS (ALL 3 MODES)
    // ----------------------------------------------------------------------
    runPrimaryAction(recordHistory = true) {
      if (this.mode === "numbers") {
        this.generateNumbers(recordHistory);
      } else if (this.mode === "list") {
        this.pickFromList(recordHistory);
      } else {
        this.rollDiceOrCoin(recordHistory);
      }
    }

    // --- MODE 1: NUMBERS ---
    validateNumbers() {
      const minVal = parseStrictInt(this.dom.numMin?.value, true);
      const maxVal = parseStrictInt(this.dom.numMax?.value, true);
      const countVal = parseStrictInt(this.dom.numCount?.value, false);

      const clearErr = () => {
        this.dom.numMin?.classList.remove("is-invalid");
        this.dom.numMax?.classList.remove("is-invalid");
        this.dom.numCount?.classList.remove("is-invalid");
        if (this.dom.numbersError) this.dom.numbersError.hidden = true;
      };

      const fail = (msg, el) => {
        clearErr();
        el?.classList.add("is-invalid");
        if (this.dom.numbersError) {
          this.dom.numbersError.textContent = msg;
          this.dom.numbersError.hidden = false;
        }
        return null;
      };

      if (minVal === null || minVal < MIN_BOUND || minVal > MAX_BOUND) {
        return fail(
          "Min must be a whole number between -1,000,000,000 and 1,000,000,000.",
          this.dom.numMin,
        );
      }
      if (maxVal === null || maxVal < MIN_BOUND || maxVal > MAX_BOUND) {
        return fail(
          "Max must be a whole number between -1,000,000,000 and 1,000,000,000.",
          this.dom.numMax,
        );
      }
      if (minVal > maxVal) {
        return fail("Min cannot be greater than Max.", this.dom.numMin);
      }
      if (countVal === null || countVal < 1 || countVal > MAX_NUM_COUNT) {
        return fail(
          `Count must be a whole number between 1 and ${MAX_NUM_COUNT}.`,
          this.dom.numCount,
        );
      }

      const rangeSize = maxVal - minVal + 1;
      if (this.state.numbers.noDuplicates && countVal > rangeSize) {
        return fail(
          `Cannot draw ${countVal} unique numbers from a range of ${formatNumber(rangeSize)}.`,
          this.dom.numCount,
        );
      }

      clearErr();
      this.state.numbers.min = minVal;
      this.state.numbers.max = maxVal;
      this.state.numbers.count = countVal;
      return { min: minVal, max: maxVal, count: countVal };
    }

    generateNumbers(recordHistory = true) {
      const valid = this.validateNumbers();
      if (!valid) {
        this.vibrate([30, 30, 30]);
        return;
      }

      const { min, max, count } = valid;
      const seed = this.getActiveSeedOrEmpty();
      const { nextUint32, seeded } = this.rng.createSource(seed);

      let results;
      if (this.state.numbers.noDuplicates) {
        results = this.rng.uniqueIntsInRange(min, max, count, nextUint32);
      } else {
        results = [];
        for (let i = 0; i < count; i++) {
          results.push(this.rng.intInRange(min, max, nextUint32));
        }
      }

      if (this.state.numbers.sort === "asc") {
        results.sort((a, b) => a - b);
      } else if (this.state.numbers.sort === "desc") {
        results.sort((a, b) => b - a);
      }

      this.dom.stageViewport.innerHTML = "";
      if (results.length === 1) {
        const valStr = formatNumber(results[0]);
        const hero = document.createElement("div");
        hero.className = "result-hero";
        if (valStr.length >= 9) hero.classList.add("result-hero--long");
        hero.textContent = valStr;
        this.dom.stageViewport.appendChild(hero);
      } else {
        const grid = document.createElement("div");
        grid.className = "result-grid";
        results.forEach((num) => {
          const chip = document.createElement("span");
          chip.className = "result-chip";
          chip.textContent = formatNumber(num);
          grid.appendChild(chip);
        });
        this.dom.stageViewport.appendChild(grid);
      }

      const metaItems = [];
      if (results.length > 1) {
        const sum = results.reduce((a, b) => a + b, 0);
        const avg = (sum / results.length).toFixed(2);
        const lo = Math.min(...results);
        const hi = Math.max(...results);
        metaItems.push(`Sum <strong>${formatNumber(sum)}</strong>`);
        metaItems.push(`Avg <strong>${avg}</strong>`);
        metaItems.push(`Min <strong>${formatNumber(lo)}</strong>`);
        metaItems.push(`Max <strong>${formatNumber(hi)}</strong>`);
      }
      if (seeded) {
        metaItems.push(`Seed <strong>${this.escapeHtml(seed)}</strong>`);
      }
      this.renderMeta(metaItems);

      this.lastCopyItems = results.map(String);
      this.lastCopyCustom = "";

      this.triggerStageAnimation();
      this.sound.play("number", this.settings.sound);
      this.vibrate(18);
      this.syncStageHeader();
      this.syncCopyButtons();
      this.persistState();

      const preview =
        results.length <= 6
          ? results.join(", ")
          : `${results.slice(0, 5).join(", ")} … (+${results.length - 5})`;

      this.announce(`Generated ${preview}`);
      if (recordHistory) {
        this.logHistory({
          mode: "Numbers",
          result: preview,
          copyValue: this.getCurrentCopyText(),
          meta: `${formatNumber(min)} to ${formatNumber(max)}${seeded ? ` · Seed: ${seed}` : ""}`,
          seeded,
        });
      }
    }

    // --- MODE 2: LIST PICKER, SHUFFLE & TEAMS ---
    showListError(msg, invalidEl = null) {
      this.dom.pickCount?.classList.remove("is-invalid");
      if (!this.dom.listError) return;
      if (!msg) {
        this.dom.listError.hidden = true;
        return;
      }
      invalidEl?.classList.add("is-invalid");
      this.dom.listError.textContent = msg;
      this.dom.listError.hidden = false;
    }

    validatePickCount() {
      const val = parseStrictInt(this.dom.pickCount?.value, false);
      if (val === null || val < 1 || val > MAX_PICK_COUNT) {
        this.showListError(
          `Winners to pick must be a whole number between 1 and ${MAX_PICK_COUNT}.`,
          this.dom.pickCount,
        );
        return null;
      }
      this.showListError("");
      this.state.list.pickCount = val;
      return val;
    }

    pickFromList(recordHistory = true) {
      const pickVal = this.validatePickCount();
      if (pickVal === null) {
        this.vibrate([30, 30, 30]);
        return;
      }

      const allItems = this.parseListItems();
      if (allItems.length === 0) {
        this.showListError("Add at least one item to pick from.");
        this.dom.listInput?.focus();
        return;
      }

      const pool = this.state.list.removePicked
        ? this.getRemainingListEntries()
        : allItems.map((text, index) => ({ text, index }));

      if (pool.length === 0) {
        this.toast("All items have been picked.", {
          actionLabel: "Restore Pool",
          duration: 4500,
          onAction: () => this.restoreListPool(),
        });
        return;
      }

      const count = Math.min(pickVal, pool.length);
      const seed = this.getActiveSeedOrEmpty();
      const { nextUint32, seeded } = this.rng.createSource(seed);

      const shuffled = this.rng.shuffle(pool, nextUint32);
      const picked = shuffled.slice(0, count);

      if (this.state.list.removePicked) {
        picked.forEach((entry) => this.eliminatedIndices.add(entry.index));
      }

      this.dom.stageViewport.innerHTML = "";
      if (picked.length === 1) {
        const tag = document.createElement("span");
        tag.className = "result-subtag";
        tag.textContent = "Selected";
        const hero = document.createElement("div");
        hero.className = "result-hero result-hero--text";
        hero.textContent = picked[0].text;
        this.dom.stageViewport.append(tag, hero);
      } else {
        const grid = document.createElement("div");
        grid.className = "result-grid";
        picked.forEach((entry, i) => {
          const chip = document.createElement("span");
          chip.className = "result-chip result-chip--text";
          const rank = document.createElement("span");
          rank.className = "result-chip-rank";
          rank.textContent = `#${i + 1}`;
          const txt = document.createElement("span");
          txt.textContent = entry.text;
          chip.append(rank, txt);
          grid.appendChild(chip);
        });
        this.dom.stageViewport.appendChild(grid);
      }

      const meta = [
        `Picked <strong>${picked.length}</strong> of <strong>${pool.length}</strong>`,
      ];
      if (this.state.list.removePicked) {
        meta.push(
          `Remaining <strong>${this.getRemainingListEntries().length}</strong>`,
        );
      }
      if (seeded) meta.push(`Seed <strong>${this.escapeHtml(seed)}</strong>`);
      this.renderMeta(meta);

      const names = picked.map((p) => p.text);
      this.lastCopyItems = names;
      this.lastCopyCustom = "";

      this.triggerStageAnimation();
      this.sound.play("pick", this.settings.sound);
      this.vibrate(22);
      this.syncListControlsUI();
      this.syncStageHeader();
      this.syncCopyButtons();
      this.persistState();

      const preview =
        names.length <= 4
          ? names.join(", ")
          : `${names.slice(0, 3).join(", ")} … (+${names.length - 3})`;
      this.announce(`Picked ${preview}`);

      if (recordHistory) {
        this.logHistory({
          mode: "List Pick",
          result: preview,
          copyValue: this.getCurrentCopyText(),
          meta: `${pool.length} items${seeded ? ` · Seed: ${seed}` : ""}`,
          seeded,
        });
      }
    }

    shuffleFullList() {
      this.showListError("");
      const pool = this.state.list.removePicked
        ? this.getRemainingListEntries().map((e) => e.text)
        : this.parseListItems();

      if (pool.length < 2) {
        this.showListError("Add at least 2 items to shuffle.");
        return;
      }

      const seed = this.getActiveSeedOrEmpty();
      const { nextUint32, seeded } = this.rng.createSource(seed);
      const shuffled = this.rng.shuffle(pool, nextUint32);

      this.dom.stageViewport.innerHTML = "";
      const grid = document.createElement("div");
      grid.className = "result-grid";
      shuffled.forEach((item, i) => {
        const chip = document.createElement("span");
        chip.className = "result-chip result-chip--text";
        const rank = document.createElement("span");
        rank.className = "result-chip-rank";
        rank.textContent = `${i + 1}.`;
        const txt = document.createElement("span");
        txt.textContent = item;
        chip.append(rank, txt);
        grid.appendChild(chip);
      });
      this.dom.stageViewport.appendChild(grid);

      const meta = [`Shuffled <strong>${shuffled.length}</strong> items`];
      if (seeded) meta.push(`Seed <strong>${this.escapeHtml(seed)}</strong>`);
      this.renderMeta(meta);

      this.lastCopyItems = null;
      this.lastCopyCustom = shuffled
        .map((item, i) => `${i + 1}. ${item}`)
        .join("\n");
      this.triggerStageAnimation();
      this.sound.play("pick", this.settings.sound);
      this.vibrate(20);
      this.syncCopyButtons();

      this.logHistory({
        mode: "Shuffle",
        result:
          shuffled.slice(0, 4).join(", ") +
          (shuffled.length > 4 ? ` … (${shuffled.length})` : ""),
        copyValue: this.lastCopyCustom,
        meta: `${shuffled.length} items${seeded ? ` · Seed: ${seed}` : ""}`,
        seeded,
      });
    }

    splitIntoTeams() {
      this.showListError("");
      const pool = this.state.list.removePicked
        ? this.getRemainingListEntries().map((e) => e.text)
        : this.parseListItems();

      const numTeams = this.state.list.teamsCount;
      if (pool.length < numTeams) {
        this.showListError(
          `Add at least ${numTeams} items to form ${numTeams} teams.`,
        );
        return;
      }

      const seed = this.getActiveSeedOrEmpty();
      const { nextUint32, seeded } = this.rng.createSource(seed);
      const shuffled = this.rng.shuffle(pool, nextUint32);

      const teams = Array.from({ length: numTeams }, () => []);
      shuffled.forEach((item, idx) => {
        teams[idx % numTeams].push(item);
      });

      this.dom.stageViewport.innerHTML = "";
      const grid = document.createElement("div");
      grid.className = "teams-grid";

      teams.forEach((members, idx) => {
        const card = document.createElement("div");
        card.className = "team-card";

        const head = document.createElement("div");
        head.className = "team-card-head";
        head.innerHTML = `<span>Team ${idx + 1}</span><span>${members.length}</span>`;

        const ul = document.createElement("ul");
        ul.className = "team-members";
        members.forEach((m) => {
          const li = document.createElement("li");
          li.textContent = m;
          ul.appendChild(li);
        });

        card.append(head, ul);
        grid.appendChild(card);
      });
      this.dom.stageViewport.appendChild(grid);

      const meta = [
        `Split <strong>${pool.length}</strong> into <strong>${numTeams}</strong> balanced teams`,
      ];
      if (seeded) meta.push(`Seed <strong>${this.escapeHtml(seed)}</strong>`);
      this.renderMeta(meta);

      this.lastCopyItems = null;
      this.lastCopyCustom = teams
        .map((members, idx) => `Team ${idx + 1}: ${members.join(", ")}`)
        .join("\n");
      this.triggerStageAnimation();
      this.sound.play("pick", this.settings.sound);
      this.vibrate(22);
      this.syncCopyButtons();

      this.logHistory({
        mode: "Teams",
        result: `${numTeams} teams (${pool.length} items)`,
        copyValue: this.lastCopyCustom,
        meta: seeded ? `Seed: ${seed}` : "Balanced shuffle",
        seeded,
      });
    }

    restoreListPool() {
      this.eliminatedIndices.clear();
      this.syncListControlsUI();
      this.syncStageHeader();
      this.toast("Pool restored.");
    }

    // --- MODE 3: TABLETOP DICE & FAIR COIN ---
    rollDiceOrCoin(recordHistory = true) {
      const d = this.state.dice;
      const seed = this.getActiveSeedOrEmpty();
      const { nextUint32, seeded } = this.rng.createSource(seed);

      if (d.subMode === "coin") {
        const flips = [];
        for (let i = 0; i < d.qty; i++) {
          const isHeads = this.rng.intInRange(0, 1, nextUint32) === 0;
          flips.push(isHeads ? "Heads" : "Tails");
          if (recordHistory) {
            if (isHeads) d.coinTally.heads += 1;
            else d.coinTally.tails += 1;
          }
        }

        this.dom.stageViewport.innerHTML = "";
        const tray = document.createElement("div");
        tray.className = "coin-tray";
        flips.forEach((face) => {
          const isH = face === "Heads";
          const disc = document.createElement("div");
          disc.className = `coin-disc ${isH ? "coin-disc--heads" : "coin-disc--tails"}`;
          disc.innerHTML = `<span class="coin-letter">${isH ? "H" : "T"}</span><span class="coin-word">${face}</span>`;
          tray.appendChild(disc);
        });
        this.dom.stageViewport.appendChild(tray);

        const total = d.coinTally.heads + d.coinTally.tails;
        if (total > 0) {
          const hPct = Math.round((d.coinTally.heads / total) * 100);
          const tPct = 100 - hPct;
          const tally = document.createElement("div");
          tally.className = "tally-wrap";
          tally.innerHTML = `
            <div class="tally-labels">
              <span>Heads ${d.coinTally.heads} (${hPct}%)</span>
              <span>Tails ${d.coinTally.tails} (${tPct}%)</span>
            </div>
            <div class="tally-track"><div class="tally-fill" style="width:${hPct}%"></div></div>
          `;
          this.dom.stageViewport.appendChild(tally);
        }

        const headsInRoll = flips.filter((f) => f === "Heads").length;
        const tailsInRoll = flips.length - headsInRoll;
        const meta = [];
        if (flips.length > 1) {
          meta.push(`Heads <strong>${headsInRoll}</strong>`);
          meta.push(`Tails <strong>${tailsInRoll}</strong>`);
        }
        if (seeded) meta.push(`Seed <strong>${this.escapeHtml(seed)}</strong>`);
        this.renderMeta(meta);

        this.lastCopyItems = flips;
        this.lastCopyCustom = "";

        this.triggerStageAnimation();
        this.sound.play("coin", this.settings.sound);
        this.vibrate(20);
        this.syncDiceControlsUI();
        this.syncCopyButtons();
        this.persistState();

        const preview = flips.join(", ");
        this.announce(`Flipped ${preview}`);
        if (recordHistory) {
          this.logHistory({
            mode: "Coin",
            result: preview,
            copyValue: this.getCurrentCopyText(),
            meta: `${d.qty} coin${d.qty > 1 ? "s" : ""}${seeded ? ` · Seed: ${seed}` : ""}`,
            seeded,
          });
        }
        return;
      }

      // Tabletop Dice
      const rolls = [];
      for (let i = 0; i < d.qty; i++) {
        rolls.push(this.rng.intInRange(1, d.sides, nextUint32));
      }

      this.dom.stageViewport.innerHTML = "";
      const tray = document.createElement("div");
      tray.className = "dice-tray";

      rolls.forEach((val) => {
        const card = document.createElement("div");
        card.className = "die-card";
        if (d.sides === 20 && val === 20) card.classList.add("is-crit-high");
        if (d.sides === 20 && val === 1) card.classList.add("is-crit-low");

        card.innerHTML = `${this.renderDieSvg(d.sides, val)}<span class="die-caption">D${d.sides}${
          d.sides === 20 && val === 20
            ? " · NAT 20"
            : d.sides === 20 && val === 1
              ? " · NAT 1"
              : ""
        }</span>`;
        tray.appendChild(card);
      });
      this.dom.stageViewport.appendChild(tray);

      const sum = rolls.reduce((a, b) => a + b, 0);
      const meta = [`Total <strong>${sum}</strong>`];
      if (rolls.length > 1) {
        meta.push(`Min <strong>${Math.min(...rolls)}</strong>`);
        meta.push(`Max <strong>${Math.max(...rolls)}</strong>`);
      }
      if (seeded) meta.push(`Seed <strong>${this.escapeHtml(seed)}</strong>`);
      this.renderMeta(meta);

      this.lastCopyItems = null;
      this.lastCopyCustom =
        rolls.length > 1
          ? `${rolls.join(", ")} (Total: ${sum})`
          : String(rolls[0]);

      this.triggerStageAnimation();
      this.sound.play("dice", this.settings.sound);
      this.vibrate(24);
      this.syncCopyButtons();
      this.persistState();

      const preview =
        rolls.length > 1 ? `${rolls.join(" + ")} = ${sum}` : String(rolls[0]);
      this.announce(`Rolled ${d.qty}D${d.sides}: ${preview}`);

      if (recordHistory) {
        this.logHistory({
          mode: `${d.qty}D${d.sides}`,
          result: preview,
          copyValue: this.lastCopyCustom,
          meta: seeded ? `Seed: ${seed}` : `Range 1–${d.sides}`,
          seeded,
        });
      }
    }

    renderDieSvg(sides, value) {
      if (sides === 6 && D6_PIPS[value]) {
        const pips = D6_PIPS[value]
          .map(
            ([cx, cy]) =>
              `<circle cx="${cx}" cy="${cy}" r="4.8" fill="currentColor"/>`,
          )
          .join("");
        return `<svg class="die-svg" viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <rect x="6" y="6" width="52" height="52" rx="12" stroke="currentColor" stroke-width="2.6"/>
          ${pips}
        </svg>`;
      }

      let shape =
        '<polygon points="32,5 56,19 56,45 32,59 8,45 8,19" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round"/>';
      let textY = 39;

      if (sides === 4) {
        shape =
          '<polygon points="32,7 57,53 7,53" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round"/>';
        textY = 44;
      } else if (sides === 8) {
        shape =
          '<polygon points="32,5 57,32 32,59 7,32" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round"/>';
      } else if (sides === 10) {
        shape =
          '<polygon points="32,5 56,26 48,55 16,55 8,26" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round"/>';
        textY = 40;
      } else if (sides === 12) {
        shape =
          '<polygon points="32,6 47.3,11 56.7,24 56.7,40 47.3,53 32,58 16.7,53 7.3,40 7.3,24 16.7,11" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round"/>';
      } else if (sides === 100) {
        shape =
          '<circle cx="32" cy="32" r="26" stroke="currentColor" stroke-width="2.5"/>';
      }

      const fontSize = value >= 100 ? 17 : 21;
      return `<svg class="die-svg" viewBox="0 0 64 64" fill="none" aria-hidden="true">
        ${shape}
        <text x="32" y="${textY}" text-anchor="middle" fill="currentColor" font-family="JetBrains Mono, ui-monospace, monospace" font-size="${fontSize}" font-weight="700">${value}</text>
      </svg>`;
    }

    renderMeta(items) {
      if (!this.dom.stageMeta) return;
      if (!items.length) {
        this.dom.stageMeta.hidden = true;
        this.dom.stageMeta.innerHTML = "";
        return;
      }
      this.dom.stageMeta.innerHTML = items
        .map((html) => `<span class="meta-item">${html}</span>`)
        .join("");
      this.dom.stageMeta.hidden = false;
    }

    escapeHtml(str) {
      return String(str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
    }

    // ----------------------------------------------------------------------
    // ROLL HISTORY
    // ----------------------------------------------------------------------
    logHistory({ mode, result, copyValue, meta, seeded }) {
      const entry = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        mode,
        result,
        copyValue,
        meta: meta || "",
        seeded: Boolean(seeded),
        timestamp: Date.now(),
      };
      this.history.unshift(entry);
      if (this.history.length > MAX_HISTORY_ITEMS) {
        this.history = this.history.slice(0, MAX_HISTORY_ITEMS);
      }
      safeStorageSet(STORAGE_KEYS.history, this.history);
      this.renderHistory();
    }

    renderHistory() {
      const todayKey = new Date().toDateString();
      let todayCount = 0;
      this.history.forEach((item) => {
        if (new Date(item.timestamp).toDateString() === todayKey)
          todayCount += 1;
      });

      if (this.dom.historyTotalRolls)
        this.dom.historyTotalRolls.textContent = String(this.history.length);
      if (this.dom.historyTodayRolls)
        this.dom.historyTodayRolls.textContent = String(todayCount);
      if (this.dom.historyBadge)
        this.dom.historyBadge.hidden = this.history.length === 0;
      if (this.dom.historyEmpty)
        this.dom.historyEmpty.hidden = this.history.length > 0;

      if (!this.dom.historyList) return;
      const frag = document.createDocumentFragment();

      this.history.forEach((item) => {
        const li = document.createElement("li");
        li.className = "history-item";

        const main = document.createElement("div");
        main.className = "history-item-main";

        const top = document.createElement("div");
        top.className = "history-item-top";

        const tag = document.createElement("span");
        tag.className = "mode-tag";
        tag.textContent = item.mode;
        top.appendChild(tag);

        if (item.seeded) {
          const sTag = document.createElement("span");
          sTag.className = "mode-tag mode-tag--seed";
          sTag.textContent = "Seeded";
          top.appendChild(sTag);
        }

        const res = document.createElement("div");
        res.className = "history-result";
        res.textContent = item.result;

        const meta = document.createElement("div");
        meta.className = "history-meta";
        const timeStr = new Date(item.timestamp).toLocaleTimeString(undefined, {
          hour: "2-digit",
          minute: "2-digit",
        });
        meta.textContent = item.meta ? `${item.meta} · ${timeStr}` : timeStr;

        main.append(top, res, meta);

        const actions = document.createElement("div");
        actions.className = "history-actions";

        const copyBtn = document.createElement("button");
        copyBtn.type = "button";
        copyBtn.className = "row-icon-btn";
        copyBtn.dataset.copyHistoryId = item.id;
        copyBtn.setAttribute("aria-label", "Copy roll result");
        copyBtn.innerHTML = ACTION_ICONS.copy;

        const delBtn = document.createElement("button");
        delBtn.type = "button";
        delBtn.className = "row-icon-btn";
        delBtn.dataset.deleteHistoryId = item.id;
        delBtn.setAttribute("aria-label", "Delete roll");
        delBtn.innerHTML = ACTION_ICONS.trash;

        actions.append(copyBtn, delBtn);
        li.append(main, actions);
        frag.appendChild(li);
      });

      this.dom.historyList.innerHTML = "";
      this.dom.historyList.appendChild(frag);
    }

    exportHistoryCsv() {
      if (!this.history.length) {
        this.toast("No roll history to export.");
        return;
      }
      const header = ["Timestamp", "Mode", "Result", "Details", "Seeded"];
      const rows = this.history.map((item) => [
        new Date(item.timestamp).toISOString(),
        item.mode,
        item.copyValue || item.result,
        item.meta || "",
        item.seeded ? "Yes" : "No",
      ]);
      const csv = [header, ...rows]
        .map((r) => r.map(escapeCsvCell).join(","))
        .join("\n");
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `alea-history-${Date.now()}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      this.toast("History exported as CSV.");
    }

    // ----------------------------------------------------------------------
    // HELPERS: COPY, VIBRATION, TOASTS, PWA
    // ----------------------------------------------------------------------
    async copyCurrentResult() {
      const text = this.getCurrentCopyText();
      if (!text) return;
      const ok = await copyText(text);
      this.toast(ok ? "Result copied to clipboard." : "Could not copy result.");
    }

    async copyProofLink() {
      const seed = this.getActiveSeedOrEmpty();
      if (!seed) return;
      const { url, itemsOmitted } = this.buildProofUrlDetails();
      const ok = await copyText(url);
      if (!ok) {
        this.toast("Could not copy link.");
        return;
      }
      this.toast(
        itemsOmitted
          ? "Proof link copied (list too long for URL — share items separately)."
          : "Verifiable proof link copied.",
        { duration: itemsOmitted ? 4200 : 2600 },
      );
    }

    vibrate(pattern) {
      if (!this.settings.vibration || !("vibrate" in navigator)) return;
      try {
        navigator.vibrate(pattern);
      } catch {}
    }

    announce(message) {
      if (!this.dom.srAnnouncer) return;
      this.dom.srAnnouncer.textContent = "";
      requestAnimationFrame(() => {
        this.dom.srAnnouncer.textContent = message;
      });
    }

    toast(
      message,
      { actionLabel = null, onAction = null, duration = 2600 } = {},
    ) {
      if (!this.dom.toastRegion) return;
      while (this.dom.toastRegion.children.length >= 2) {
        this.dom.toastRegion.firstElementChild.remove();
      }

      const el = document.createElement("div");
      el.className = "toast";

      const text = document.createElement("span");
      text.textContent = message;
      el.appendChild(text);

      let timerId = null;
      const dismiss = () => {
        clearTimeout(timerId);
        el.classList.remove("is-visible");
        setTimeout(() => el.remove(), 180);
      };

      if (actionLabel && typeof onAction === "function") {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "toast-action";
        btn.textContent = actionLabel;
        btn.addEventListener("click", () => {
          onAction();
          dismiss();
        });
        el.appendChild(btn);
      }

      this.dom.toastRegion.appendChild(el);
      requestAnimationFrame(() => el.classList.add("is-visible"));
      timerId = setTimeout(dismiss, duration);
    }

    setupPwa() {
      window.addEventListener("beforeinstallprompt", (e) => {
        e.preventDefault();
        this.deferredInstallPrompt = e;
        if (this.dom.installAppBtn) this.dom.installAppBtn.hidden = false;
      });

      this.dom.installAppBtn?.addEventListener("click", async () => {
        if (!this.deferredInstallPrompt) return;
        this.deferredInstallPrompt.prompt();
        await this.deferredInstallPrompt.userChoice;
        this.deferredInstallPrompt = null;
        this.dom.installAppBtn.hidden = true;
      });

      window.addEventListener("appinstalled", () => {
        if (this.dom.installAppBtn) this.dom.installAppBtn.hidden = true;
        this.toast("Alea installed for offline use.");
      });

      if ("serviceWorker" in navigator) {
        window.addEventListener("load", async () => {
          try {
            const reg = await navigator.serviceWorker.register("./sw.js");
            reg.addEventListener("updatefound", () => {
              const worker = reg.installing;
              if (!worker) return;
              worker.addEventListener("statechange", () => {
                if (
                  worker.state === "installed" &&
                  navigator.serviceWorker.controller
                ) {
                  this.toast("New version of Alea is ready.", {
                    actionLabel: "Reload",
                    duration: 8000,
                    onAction: () => window.location.reload(),
                  });
                }
              });
            });
          } catch {}
        });
      }
    }

    // ----------------------------------------------------------------------
    // EVENT BINDINGS
    // ----------------------------------------------------------------------
    bindEvents() {
      this.dom.brandHome?.addEventListener("click", (e) => {
        e.preventDefault();
        this.setMode("numbers");
      });

      window.addEventListener("hashchange", () => {
        const prevMode = this.mode;
        const hydrated = this.hydrateFromHash();
        this.syncInputsFromState();
        if (!hydrated && this.mode !== prevMode) {
          this.clearCurrentResult();
          this.renderModeUI();
          this.renderPlaceholder();
        } else {
          this.renderModeUI();
          if (hydrated) this.runPrimaryAction(false);
        }
      });

      this.dom.modeTabs.forEach((tab) => {
        tab.addEventListener("click", () => this.setMode(tab.dataset.mode));
      });

      this.dom.historyBtn?.addEventListener("click", (e) => {
        this.renderHistory();
        this.overlays.open(this.dom.historyDrawer, e.currentTarget);
      });

      this.dom.settingsBtn?.addEventListener("click", (e) => {
        this.overlays.open(this.dom.settingsDrawer, e.currentTarget);
      });

      // Primary Stage Actions
      this.dom.primaryActionBtn?.addEventListener("click", () =>
        this.runPrimaryAction(true),
      );
      this.dom.copyResultBtn?.addEventListener("click", () =>
        this.copyCurrentResult(),
      );
      this.dom.copyResultTopBtn?.addEventListener("click", () =>
        this.copyCurrentResult(),
      );
      this.dom.copyProofBtn?.addEventListener("click", () =>
        this.copyProofLink(),
      );

      // Numbers Panel Events
      this.dom.rangeBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
          const [min, max] = btn.dataset.range.split(",").map(Number);
          this.state.numbers.min = min;
          this.state.numbers.max = max;
          if (this.dom.numMin) this.dom.numMin.value = String(min);
          if (this.dom.numMax) this.dom.numMax.value = String(max);
          this.validateNumbers();
          this.renderModeUI();
          this.persistState();
        });
      });

      const intFields = [
        [this.dom.numMin, true],
        [this.dom.numMax, true],
        [this.dom.numCount, false],
      ];

      intFields.forEach(([input, allowNeg]) => {
        input?.addEventListener("keydown", (e) => {
          const blocked = allowNeg
            ? ["e", "E", "+", "."]
            : ["e", "E", "+", "-", "."];
          if (blocked.includes(e.key)) {
            e.preventDefault();
            return;
          }
          if (e.key === "Enter") {
            e.preventDefault();
            this.generateNumbers(true);
          }
        });

        input?.addEventListener("input", () => {
          if (this.validateNumbers()) {
            this.renderModeUI();
            this.persistState();
          }
        });
      });

      this.dom.noDuplicatesToggle?.addEventListener("change", (e) => {
        this.state.numbers.noDuplicates = e.target.checked;
        this.validateNumbers();
        this.persistState();
      });

      this.dom.sortBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
          this.state.numbers.sort = btn.dataset.sort;
          this.syncNumbersControlsUI();
          this.persistState();
        });
      });

      // List Panel Events
      this.dom.listPresetBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
          const items = LIST_PRESETS[btn.dataset.listPreset];
          if (!items) return;
          this.state.list.rawText = items.join("\n");
          if (this.dom.listInput)
            this.dom.listInput.value = this.state.list.rawText;
          this.eliminatedIndices.clear();
          this.showListError("");
          this.syncListControlsUI();
          this.syncStageHeader();
          this.persistState();
        });
      });

      this.dom.clearListBtn?.addEventListener("click", () => {
        this.state.list.rawText = "";
        if (this.dom.listInput) this.dom.listInput.value = "";
        this.eliminatedIndices.clear();
        this.showListError("");
        this.syncListControlsUI();
        this.syncStageHeader();
        this.persistState();
      });

      this.dom.listInput?.addEventListener("input", (e) => {
        this.state.list.rawText = e.target.value;
        this.eliminatedIndices.clear();
        this.showListError("");
        this.syncListControlsUI();
        this.syncStageHeader();
        this.persistState();
      });

      this.dom.pickCount?.addEventListener("keydown", (e) => {
        if (["e", "E", "+", "-", "."].includes(e.key)) {
          e.preventDefault();
          return;
        }
        if (e.key === "Enter") {
          e.preventDefault();
          this.pickFromList(true);
        }
      });

      this.dom.pickCount?.addEventListener("input", () => {
        if (this.validatePickCount() !== null) {
          this.renderModeUI();
          this.persistState();
        }
      });

      this.dom.removePickedToggle?.addEventListener("change", (e) => {
        this.state.list.removePicked = e.target.checked;
        if (!e.target.checked) this.eliminatedIndices.clear();
        this.syncListControlsUI();
        this.syncStageHeader();
        this.persistState();
      });

      this.dom.restorePoolBtn?.addEventListener("click", () =>
        this.restoreListPool(),
      );
      this.dom.shuffleListBtn?.addEventListener("click", () =>
        this.shuffleFullList(),
      );
      this.dom.splitTeamsBtn?.addEventListener("click", () =>
        this.splitIntoTeams(),
      );

      this.dom.teamsDecBtn?.addEventListener("click", () => {
        this.state.list.teamsCount = clamp(
          this.state.list.teamsCount - 1,
          2,
          8,
        );
        this.syncListControlsUI();
        this.persistState();
      });

      this.dom.teamsIncBtn?.addEventListener("click", () => {
        this.state.list.teamsCount = clamp(
          this.state.list.teamsCount + 1,
          2,
          8,
        );
        this.syncListControlsUI();
        this.persistState();
      });

      // Dice & Coin Panel Events
      this.dom.chanceSubBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
          this.state.dice.subMode =
            btn.dataset.chanceSub === "coin" ? "coin" : "dice";
          this.clearCurrentResult();
          this.renderModeUI();
          this.renderPlaceholder();
          this.persistState();
        });
      });

      this.dom.dieSideBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
          this.state.dice.sides = Number(btn.dataset.dieSides);
          this.renderModeUI();
          this.persistState();
        });
      });

      this.dom.chanceDecBtn?.addEventListener("click", () => {
        const maxQty =
          this.state.dice.subMode === "coin" ? MAX_COIN_QTY : MAX_DICE_QTY;
        this.state.dice.qty = clamp(this.state.dice.qty - 1, 1, maxQty);
        this.renderModeUI();
        this.persistState();
      });

      this.dom.chanceIncBtn?.addEventListener("click", () => {
        const maxQty =
          this.state.dice.subMode === "coin" ? MAX_COIN_QTY : MAX_DICE_QTY;
        this.state.dice.qty = clamp(this.state.dice.qty + 1, 1, maxQty);
        this.renderModeUI();
        this.persistState();
      });

      this.dom.resetCoinTallyBtn?.addEventListener("click", () => {
        this.state.dice.coinTally = { heads: 0, tails: 0 };
        this.syncDiceControlsUI();
        this.persistState();
        if (this.mode === "dice" && this.state.dice.subMode === "coin") {
          this.clearCurrentResult();
          this.syncCopyButtons();
          this.renderPlaceholder();
        }
        this.toast("Coin tally reset.");
      });

      // Seed Strip Events
      this.dom.seedModeToggle?.addEventListener("change", (e) => {
        this.state.seed.enabled = e.target.checked;
        if (e.target.checked && !this.state.seed.value.trim()) {
          this.state.seed.value = this.rng.generateSeedPhrase();
          if (this.dom.seedInput)
            this.dom.seedInput.value = this.state.seed.value;
        }
        this.syncSeedUI();
        this.persistState();
      });

      this.dom.seedInput?.addEventListener("input", (e) => {
        this.state.seed.value = e.target.value;
        this.syncSeedUI();
        this.persistState();
      });

      this.dom.seedInput?.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          this.runPrimaryAction(true);
        }
      });

      this.dom.randomSeedBtn?.addEventListener("click", () => {
        this.state.seed.value = this.rng.generateSeedPhrase();
        if (this.dom.seedInput)
          this.dom.seedInput.value = this.state.seed.value;
        this.syncSeedUI();
        this.persistState();
      });

      this.dom.copySeedLinkBtn?.addEventListener("click", () =>
        this.copyProofLink(),
      );

      // Settings Drawer Events
      this.dom.themeBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
          this.settings.theme = btn.dataset.themeOption;
          this.applySettings();
        });
      });

      this.dom.accentBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
          this.settings.accent = btn.dataset.accent;
          this.applySettings();
        });
      });

      this.dom.accentPicker?.addEventListener("input", (e) => {
        this.settings.accent = e.target.value;
        this.applySettings();
      });

      this.dom.copySepBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
          this.settings.copySep = btn.dataset.copySep;
          this.applySettings();
        });
      });

      this.dom.soundToggle?.addEventListener("change", (e) => {
        this.settings.sound = e.target.checked;
        this.applySettings();
      });

      this.dom.vibrationToggle?.addEventListener("change", (e) => {
        this.settings.vibration = e.target.checked;
        this.applySettings();
      });

      this.dom.animationToggle?.addEventListener("change", (e) => {
        this.settings.animation = e.target.checked;
        this.applySettings();
      });

      this.dom.resetSettingsBtn?.addEventListener("click", () => {
        this.settings = { ...DEFAULT_SETTINGS };
        this.applySettings();
        this.toast("Settings restored to defaults.");
      });

      // History Drawer Events
      this.dom.historyList?.addEventListener("click", async (e) => {
        const copyBtn = e.target.closest("[data-copy-history-id]");
        if (copyBtn) {
          const item = this.history.find(
            (h) => h.id === copyBtn.dataset.copyHistoryId,
          );
          if (item) {
            const ok = await copyText(item.copyValue || item.result);
            this.toast(ok ? "Copied from history." : "Copy failed.");
          }
          return;
        }
        const delBtn = e.target.closest("[data-delete-history-id]");
        if (delBtn) {
          this.history = this.history.filter(
            (h) => h.id !== delBtn.dataset.deleteHistoryId,
          );
          safeStorageSet(STORAGE_KEYS.history, this.history);
          this.renderHistory();
        }
      });

      this.dom.exportHistoryBtn?.addEventListener("click", () =>
        this.exportHistoryCsv(),
      );

      this.dom.clearHistoryBtn?.addEventListener("click", () => {
        if (!this.history.length) {
          this.toast("History is already empty.");
          return;
        }
        this.history = [];
        safeStorageSet(STORAGE_KEYS.history, this.history);
        this.renderHistory();
        this.toast("Roll history cleared.");
      });

      // Footer & Modals
      this.dom.shortcutsBtn?.addEventListener("click", (e) => {
        this.overlays.open(this.dom.shortcutsModal, e.currentTarget);
      });

      this.dom.aboutBtn?.addEventListener("click", (e) => {
        this.overlays.open(this.dom.aboutModal, e.currentTarget);
      });

      this.dom.shareBtn?.addEventListener("click", async (e) => {
        const trigger = e.currentTarget;
        const { url: shareUrl } = this.buildProofUrlDetails();
        if (this.dom.shareUrlInput) this.dom.shareUrlInput.value = shareUrl;

        if (navigator.share) {
          try {
            await navigator.share({
              title: "Alea — Fair Random Number, List Picker & Dice Generator",
              text: "Try Alea — cryptographically fair numbers, giveaway list picker, team splitter, dice & coin.",
              url: shareUrl,
            });
            return;
          } catch (err) {
            if (err && err.name === "AbortError") return;
          }
        }
        this.overlays.open(this.dom.shareModal, trigger);
      });

      this.dom.copyShareUrlBtn?.addEventListener("click", async () => {
        const url = this.dom.shareUrlInput?.value || SHARE_BASE_URL;
        const ok = await copyText(url);
        this.toast(ok ? "Link copied to clipboard." : "Could not copy link.");
      });

      this.dom.socialBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
          const url = this.dom.shareUrlInput?.value || SHARE_BASE_URL;
          const text =
            "Alea — Fair Random Number, List Picker & Dice Generator:";
          const platform = btn.dataset.platform;
          let target = "";
          if (platform === "twitter") {
            target = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`;
          } else if (platform === "whatsapp") {
            target = `https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`;
          } else if (platform === "telegram") {
            target = `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`;
          }
          if (target)
            window.open(
              target,
              "_blank",
              "noopener,noreferrer,width=600,height=480",
            );
        });
      });

      // Global Keyboard Shortcuts
      document.addEventListener("keydown", (e) => this.handleGlobalKeydown(e));
    }

    handleGlobalKeydown(e) {
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      const tag = e.target?.tagName;
      const isTyping =
        tag === "INPUT" ||
        tag === "TEXTAREA" ||
        tag === "SELECT" ||
        e.target?.isContentEditable;
      if (isTyping || this.overlays.isOpen()) return;

      switch (e.key) {
        case " ":
          e.preventDefault();
          if (document.activeElement instanceof HTMLButtonElement) {
            document.activeElement.blur();
          }
          this.runPrimaryAction(true);
          break;
        case "c":
        case "C":
          if (this.getCurrentCopyText()) {
            e.preventDefault();
            this.copyCurrentResult();
          }
          break;
        case "1":
          e.preventDefault();
          this.setMode("numbers");
          break;
        case "2":
          e.preventDefault();
          this.setMode("list");
          break;
        case "3":
          e.preventDefault();
          this.setMode("dice");
          break;
        case "h":
        case "H":
          e.preventDefault();
          this.renderHistory();
          this.overlays.open(this.dom.historyDrawer, this.dom.historyBtn);
          break;
        case ",":
          e.preventDefault();
          this.overlays.open(this.dom.settingsDrawer, this.dom.settingsBtn);
          break;
        case "?":
          e.preventDefault();
          this.overlays.open(this.dom.shortcutsModal, this.dom.shortcutsBtn);
          break;
        default:
          break;
      }
    }
  }

  // Boot once DOM is ready
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => {
      window.alea = new AleaApp();
    });
  } else {
    window.alea = new AleaApp();
  }
})();
