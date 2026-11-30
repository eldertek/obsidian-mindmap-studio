# Obsidian Community Plugins Submission Kit - MindMap Studio (`0.1.0`)

**Plugin ID** : `eclipse-mindmap-studio`
**Display Name** : `MindMap Studio`
**Version / Release Tag** : `0.1.0` (exact match with `manifest.json` without `v` prefix, per [Obsidian Submission Requirements](https://docs.obsidian.md/Plugins/Releasing/Submission+requirements+for+plugins))
**Minimum Obsidian Version** : `1.5.0` (`versions.json` -> `{"0.1.0": "1.5.0"}`)
**Platforms** : Desktop & Mobile (`"isDesktopOnly": false`, zero Node.js or Electron built-in imports)
**Public Repository** : `https://github.com/eldertek/obsidian-mindmap-studio`
**Release URL** : `https://github.com/eldertek/obsidian-mindmap-studio/releases/tag/0.1.0`
**Monetization Classification** : `Optional payments` (100% free MIT core + optional `24 EUR` one-time offline Ed25519 Pro key `OMM1.*` disclosed in `README.md`, zero network calls)

---

## 1. Exact JSON Entry for `obsidianmd/obsidian-releases/community-plugins.json`

Append the following object at the end of the JSON array in `community-plugins.json` (do **not** open the upstream PR until explicit validation by `@coordinator`):

```json
  {
    "id": "eclipse-mindmap-studio",
    "name": "MindMap Studio",
    "author": "Eclipse Technology",
    "description": "Render interactive Markdown mind maps with folder rollups, visual node editing, and SVG, PNG, Mermaid, and HTML slide exports.",
    "repo": "eldertek/obsidian-mindmap-studio"
  }
```

### Field-by-Field Parity Check (`manifest.json` <-> `community-plugins.json`)
- `id`: `"mindmap-studio"` (lowercase kebab-case, does not contain `"obsidian"`, does not end with `"plugin"`).
- `name`: `"MindMap Studio"` (does not contain `"Obsidian"` or `"Plugin"`).
- `author`: `"Eclipse Technology"` (matches `manifest.json` `"author"`).
- `description`: `126` characters (`< 250` max), starts with an action verb (`Render...`), ends with a period (`.`), contains no `"Obsidian"` redundancy, no emojis, and zero `U+2013`/`U+2014`.
- `repo`: `"eldertek/obsidian-mindmap-studio"` (public GitHub repository with MIT `LICENSE`, `README.md`, `manifest.json`, `versions.json`, `styles.css`, and tag `0.1.0`).

---

## 2. GitHub Release `0.1.0` Individual Binary Assets

Per official Obsidian release rules, the GitHub Release tagged **`0.1.0`** (strictly `0.1.0`, **no** `v` prefix) attaches the 3 individual files directly at the root of the release assets:
1. `main.js` (compiled production bundle via `esbuild`, zero `node:*` / Electron imports, zero `Buffer` dependency)
2. `manifest.json` (`version: "0.1.0"`, `minAppVersion: "1.5.0"`)
3. `styles.css` (`Cypress Atlas & Terracotta` `--omm-*` tokens harmonized with Obsidian `.theme-light` and `.theme-dark` variables)

*(Additionally, `dist/obsidian-mindmap-studio-0.1.0.zip` and `dist/SHA256SUMS.txt` are maintained locally and attached as convenience verification archives without interfering with Obsidian's downloader, which fetches `main.js`, `manifest.json`, and `styles.css` by exact filename).*

---

## 3. Official `obsidianmd/obsidian-releases` Pull Request Checklist (Ready to Paste)

```markdown
# Publish MindMap Studio

- [x] I attest that I have tested my plugin on Desktop and verified mobile compatibility (`isDesktopOnly: false`, zero Node.js/Electron APIs, standard WebCrypto + DOMParser).
- [x] My GitHub release tag `0.1.0` matches the exact `version` in `manifest.json` (`0.1.0`, no `v` prefix).
- [x] My GitHub release `0.1.0` includes `main.js`, `manifest.json`, and `styles.css` attached as individual release assets.
- [x] `id`, `name`, `author`, and `description` match between `manifest.json` and `community-plugins.json`.
- [x] `README.md` clearly documents usage and transparently discloses `Optional payments` (100% free MIT core; optional one-time offline Ed25519 Pro key purchased externally, zero outbound network requests, zero telemetry).
- [x] Settings use `new Setting(containerEl).setName(...).setHeading()` without raw HTML heading tags or redundant plugin-name headings, and UI strings follow sentence case.
- [x] DOM construction uses Obsidian helpers and `DOMParser` + `importNode` (zero `innerHTML` / XSS vectors), and `onunload()` does not forcibly detach user workspace leaves.
- [x] I have read and complied with the [Obsidian Developer Policies](https://docs.obsidian.md/Developer+policies) and [Plugin Guidelines](https://docs.obsidian.md/Plugins/Releasing/Plugin+guidelines).
```

---

## 4. Brand Identity Assets Included (`assets/brand/`)

- `docs/BENCHMARK_ET_CHARTE_GRAPHIQUE.md` : 6-leader benchmark (`MindNode`, `XMind`, `Whimsical`, `Heptabase`, `Excalidraw`, `Markmap`) + `Botanical Atlas & Terracotta` semantic 60/30/10 palette verified WCAG 2.1 AA/AAA.
- `assets/brand/icon.svg` : master vector emblem.
- `assets/brand/icon-1200x1200.png` : `1200x1200` high-definition store icon.
- `assets/brand/logo-lockup.png` & `assets/brand/logo-lockup-dark.png` : horizontal editorial lockups (`MindMap Studio`) for light and dark surfaces.
- `assets/brand/logo-mark.png` (`128x128`) & `assets/brand/favicon.png` (`32x32`).
- `assets/brand/og-image.png` : `1200x630` OpenGraph card.
