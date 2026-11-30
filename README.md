<p align="left">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/brand/logo-lockup-dark.png">
    <img src="assets/brand/logo-lockup.png" alt="MindMap Studio - Interactive Markdown Cartography for Obsidian" height="82">
  </picture>
</p>

# MindMap Studio

**Render interactive Markdown mind maps inside Obsidian (`1.5.0+`, Desktop & Mobile)** with a **100% free MIT core** and an optional **100% offline Ed25519 Pro toolkit (`OMM1.*`)** for multi-note folder rollups, bi-directional visual node editing, and executive exports.

<p align="center">
  <img src="assets/brand/og-image.png" alt="MindMap Studio preview showing Cypress Atlas Markdown cartography" width="860">
</p>

---

## Feature Matrix (Free MIT Core vs. Optional Pro)

| Capability | Free MIT Core | Optional Pro (`OMM1.*`) |
|---|---|---|
| Real-time single-note Markdown to SVG mind map (`#` headings, nested lists, tasks, `[[wikilinks]]`) | Included (Free forever) | Included |
| Lossless YAML frontmatter & fenced code block (` ``` ` / `~~~`) immunity | Included | Included |
| Pointer pan, wheel zoom, subtree folding (`+N` badge), and keyboard navigation (`j`/`k`, `Space`, `0`) | Included | Included |
| 6 editorial color palettes (`Cypress Atlas`, `Botanical Jade`, `Nordic Slate`, `Terracotta Editorial`, `Monochrome Print`, `Cobalt Blueprint`) + Obsidian light/dark sync | Included | Included |
| Desktop & Mobile support (`isDesktopOnly: false`, zero Node/Electron runtime lock-in) | Included | Included |
| **Folder map** (whole Obsidian folder -> subfolders -> notes -> headings) & **Linked graph** (2-hop `[[wikilink]]` traversal) | - | Unlocked offline |
| **Bi-directional visual node editing** (rename, add child, reorder siblings up/down, delete subtree directly on the map) | - | Unlocked offline |
| **Watermark-free exports**: standalone **SVG 1.1**, Retina **PNG (`2x`/`3x`/`4x`)**, **Mermaid `mindmap`** (`.mmd`), and **HTML slide deck** (`.slides.html` + print-to-PDF) | - | Unlocked offline |

---

## Installation

### From Obsidian Community Plugins (once approved)
1. Open **Settings -> Community plugins** in Obsidian.
2. Select **Browse**, search for **MindMap Studio**, and click **Install** then **Enable**.

### Via BRAT or Manual Release Assets (`0.1.0`)
1. Download `main.js`, `manifest.json`, and `styles.css` directly from the [latest GitHub Release (`0.1.0`)](https://github.com/eldertek/obsidian-mindmap-studio/releases/tag/0.1.0).
2. Place all three files inside `<your-vault>/.obsidian/plugins/mindmap-studio/`.
3. Reload Obsidian and enable **MindMap Studio** under **Settings -> Community plugins**.

---

## Quick Start & Keyboard Shortcuts

1. Open any Markdown note and click the **Open MindMap Studio** ribbon icon (or run the command **MindMap Studio: Open interactive mind map for active note**).
2. Navigate and fold branches straight from your keyboard:
   - `j` / `ArrowDown` and `k` / `ArrowUp`: move selection across visible nodes.
   - `Space` or **Double-click**: fold or unfold the selected branch (`+N` hidden descendant badge).
   - `+` / `-`: zoom in or out; `0`: fit the mind map cleanly to the pane.
   - `Ctrl + Double-click` on a node containing a `[[wikilink]]`: open the linked note in your workspace.

---

## Optional Payments, Privacy & Network Disclosure

In full compliance with the [Obsidian Developer Policies](https://docs.obsidian.md/Developer+policies) and [Plugin Guidelines](https://docs.obsidian.md/Plugins/Releasing/Plugin+guidelines):

- **Free Core & Optional Payment (`Optional payments`)**: Every core single-note mind mapping feature is **100% free and open source under the MIT License**, with no account required, no time limit, and no nag screens. Advanced power-user workflows (multi-note folder/linked maps, bi-directional visual node editing, and watermark-free SVG/PNG/Mermaid/HTML slide exports) can optionally be unlocked with a one-time **MindMap Studio Pro** key (`24 EUR` lifetime license, purchased and managed externally at [eclipse-technology.eu/espace-client](https://eclipse-technology.eu/espace-client/)).
- **100% Offline Verification & Zero Telemetry**: License verification uses standard browser **WebCrypto `SubtleCrypto` (`Ed25519`)** locally inside Obsidian (`OMM1.<payload>.<signature>`). **MindMap Studio makes zero outbound network requests**, collects **zero telemetry or analytics**, loads **zero external CDN fonts or scripts**, and never reads or writes files outside your active Obsidian vault.

---

## Build & Verification from Source

```bash
npm ci
npm run typecheck
npm test
npm run build
```

---

## License & Attribution

Licensed under the **MIT License** (see [LICENSE](LICENSE) and [NOTICE](NOTICE)).
Original `obsidian-mind-map` concept Copyright (c) 2020 James Lynch (MIT); complete TypeScript architecture, lossless AST editor, multi-note graph engine, `Cypress Atlas` design system, and WebCrypto `Ed25519` offline Pro toolkit Copyright (c) 2026 **Eclipse Technology** (André Théo LAURET).
