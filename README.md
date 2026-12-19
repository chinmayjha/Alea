<p align="center">
  <a href="https://alea.chinmayjha.tech/">
    <img src="./assets/icons/readme-banner.svg" alt="Alea — Fair Random Number, List Picker & Dice Generator" width="100%" />
  </a>
</p>

<p align="center">
  <strong>A cryptographically fair randomizer for numbers, giveaways, teams, dice, and coin flips.</strong><br/>
  Zero modulo bias. Optional verifiable seed links. Zero ads. Runs completely offline.
</p>

<p align="center">
  <a href="https://alea.chinmayjha.tech/"><strong>Live App</strong></a> ·
  <a href="https://alea.chinmayjha.tech/#numbers">Numbers</a> ·
  <a href="https://alea.chinmayjha.tech/#list">List Picker</a> ·
  <a href="https://alea.chinmayjha.tech/#dice">Dice &amp; Coin</a>
</p>

---

## Why Alea?

Most online randomizers are slow, ad-heavy pages powered by a naive `Math.random()` call—often introducing subtle modulo bias and offering no way to prove a giveaway draw wasn't rigged.

**Alea** is built as a fast, distraction-free chance instrument:
* **Unbiased CSPRNG by Default:** Draws entropy directly from the browser's Web Crypto API (`crypto.getRandomValues`) using 32-bit **rejection sampling** so every integer in your range has mathematically identical probability.
* **Optional Verifiable Seed Mode:** Toggle Seed Mode to switch to a deterministic `cyrb128` + `sfc32` PRNG feeding the exact same unbiased sampler. Share a single **Proof Link** (`#numbers?min=1&max=100&seed=...`) so anyone can independently reproduce and verify the exact draw.
* **Zero External JS Dependencies:** Pure HTML, CSS, and vanilla JavaScript with inline SVGs and synthesized Web Audio sound effects.

---

## Features

### Three Focused Modes

* **Numbers**
  * Custom **Min & Max** from `-1,000,000,000` to `+1,000,000,000` with quick range chips (`1–10`, `1–100`, `1–1000`, `0–99`, `-100–100`).
  * Generate **1 to 100** integers at once with an $O(k)$ **No Duplicates** toggle and **Sort** control (`As Drawn`, `Low → High`, `High → Low`).
  * Live **Sum, Average, Min & Max** summary on multi-draws, plus configurable comma or newline clipboard formatting.
* **List Picker & Team Splitter**
  * Paste names, tasks, or options (one per line or comma-separated) or load quick presets (`Yes / No`, `Rock · Paper · Scissors`, `Weekdays`, `Sample Names`).
  * Pick **1 to 50** winners with optional **Elimination Mode** (*Remove after pick* with index-safe tracking and 1-click **Restore Pool**).
  * One-click **Shuffle List** (unbiased Fisher-Yates) and **Split into Teams** (`2–8` balanced groups with copyable roster output).
* **Tabletop Dice & Fair Coin**
  * Roll **1 to 12** polyhedral dice (`D4`, `D6`, `D8`, `D10`, `D12`, `D20`, `D100`) with custom geometric inline SVGs, classic D6 pips, live **Total / Min / Max**, and `NAT 20` / `NAT 1` highlights.
  * Flip **1 to 10** cryptographic coins at once with a persistent **Heads vs. Tails** session tally bar and percentage split.

### Craft & Offline Capabilities
* **Local Roll History:** Privately saves your last 100 draws with mode badges, timestamps, one-click copy, and CSV export.
* **3 Offline-First Themes:** **Slate** (matte dark), **Chalk** (WCAG AAA light), and **OLED** (true black), plus 6 accent presets and a custom accent color picker with automatic WCAG contrast calculation.
* **Tactile Web Audio Synthesis:** Crisp, subtle synthesized sounds for numbers, list picks, dice, and coins (reusing a single leak-free `AudioContext`) plus optional mobile haptics.
* **Installable Offline PWA:** Root-scoped Service Worker (`sw.js`) with home-screen shortcuts straight to Numbers, List Picker, or Dice & Coin.

---

## Keyboard Shortcuts

| Key | Action |
| :--- | :--- |
| `Space` | Generate / Pick / Roll active mode |
| `C` | Copy current result to clipboard |
| `1` `2` `3` | Switch to Numbers / List Picker / Dice & Coin |
| `H` | Open Roll History drawer |
| `,` | Open Settings drawer |
| `?` | View Keyboard Shortcuts |
| `Esc` | Close active drawer or modal |

---

## Project Structure

```text
.
├── index.html                   # Semantic app shell, inline SVGs, SEO & JSON-LD
├── 404.html                     # Theme-synced custom error page
├── sw.js                        # Root-scoped offline-first Service Worker
├── robots.txt                   # Search engine crawler directives
├── sitemap.xml                  # Canonical XML sitemap
├── config/
│   └── manifest.json            # PWA metadata & mode shortcuts
└── assets/
    ├── css/
    │   └── styles.css           # Design tokens, 3 themes, responsive layout
    ├── js/
    │   └── script.js            # CSPRNG & sfc32 seed engine, 3 modes, Web Audio, History
    └── icons/
        ├── favicon.svg          # Vector brand mark
        ├── favicon.png          # 512x512 PWA / Apple touch icon
        ├── og-image.svg         # Source 1200x630 social preview card
        ├── og-image.png         # Exported Open Graph image
        └── readme-banner.svg    # GitHub repository hero banner
```

---

## Running Locally

No build tools, bundlers, or package managers required. Serve the root folder over HTTP so Service Worker and PWA features work properly:

```bash
# Clone the repository
git clone [https://github.com/chinmayjha/alea.git](https://github.com/chinmayjha/alea.git)
cd alea

# Option 1: Python
python3 -m http.server 8080

# Option 2: Node.js
npx serve .
```

Then open `http://localhost:8080` in your browser.

---

## License

Released under the [MIT License](./LICENSE).

Built by [Chinmay Jha](https://chinmayjha.tech).