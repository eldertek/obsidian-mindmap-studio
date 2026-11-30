# Changelog

All notable changes to **MindMap Studio** (`mindmap-studio`) are documented in this file.

## 0.1.0 - 2026-11-30

### Added
- **Free MIT Core Engine**: Real-time Markdown-to-SVG mind map renderer for Obsidian `1.5.0+` (Desktop and Mobile), supporting ATX headings (`#` to `######`), nested unordered and ordered lists, task checkboxes (`[ ]` / `[x]`), and `[[wikilinks]]` with zero external CDN requests.
- **Botanical Atlas & Terracotta Identity (`cypress-atlas`)**: Dedicated editorial color system (`#0F5247` / `#148F77` Cypress Viridian and `#C25127` / `#E06D44` Terracotta focal accents) harmonized with Obsidian `.theme-light` and `.theme-dark` CSS variables, plus 5 additional palettes (`Botanical Jade`, `Nordic Slate`, `Terracotta Editorial`, `Monochrome Print`, `Cobalt Blueprint`).
- **Lossless Frontmatter & Code Fence Protection**: Preserves YAML frontmatter metadata and ignores `#` comments or `-` lines inside fenced code blocks (` ``` ` and `~~~`).
- **Keyboard-First Navigation**: Pointer pan, smooth wheel zoom, subtree folding with `+N` hidden node counters (`Space` or double-click), linear node traversal (`j`/`k` or `ArrowDown`/`ArrowUp`), and `0` fit-to-stage shortcut.
- **Optional Offline Ed25519 Pro Verifier (`OMM1.*`)**: Pure WebCrypto `SubtleCrypto` Ed25519 signature verification with zero outbound network calls, zero telemetry, and zero Node.js runtime dependencies (`isDesktopOnly: false`).
- **Pro Multi-Note Vault Rollups**: Folder hierarchy mind maps (`Folder map`) and 2-hop `[[wikilink]]` knowledge graphs (`Linked graph`) with cycle protection.
- **Pro Bi-Directional Visual Node Editing**: Rename headings/list items, append child branches, reorder siblings with their full subtrees up/down, or delete branches directly from the mind map without corrupting YAML frontmatter or Windows CRLF line endings.
- **Pro Watermark-Free Executive Exports**: Standalone XML SVG 1.1 vector files, high-DPI Retina PNG (`2x`, `3x`, `4x`), Mermaid `mindmap` diagrams (`.mmd`), and responsive keyboard-navigable HTML slide decks (`.slides.html`) with print-to-PDF support.
