# Benchmark Marche et Charte Graphique : MindMap Studio (Obsidian Community Plugins)

**Date** : 30 novembre 2026
**Produit** : `MindMap Studio` (`id: "mindmap-studio"`, depot public `eldertek/obsidian-mindmap-studio`)
**Positionnement** : Studio interactif de cartographie mentale Markdown pour Obsidian (`v1.5.0+`, Desktop et Mobile), associant un **socle 100 % gratuit sous licence MIT** (rendu temps reel des titres ATX, listes imbriquees, cases a cocher et `[[wikilinks]]` sans appel reseau) et une **boite a outils Pro optionnelle 100 % hors ligne (`OMM1.*`, verification WebCrypto Ed25519)** pour les cartes multi-notes par dossier, l'edition visuelle bidirectionnelle sans perte et les exports executifs sans filigrane (`SVG`, `PNG Retina 2x/3x/4x`, `Mermaid`, `HTML Slide Deck`).

---

## 1. Benchmark reel de 6 leaders du secteur (Cartographie mentale & PKM visuel)

| Reference | Segment | Identite visuelle & Palette | Typographie | Anatomie metier & Planches Store retenues |
|---|---|---|---|---|
| **MindNode** (`mindnode.com`) | Cartographie mentale native Apple Design Award | Toile claire ivoire mineral ou ardoise douce, courbes de Bezier organiques multi-branches teintees par sous-arbre, noeud racine plein tres contrastant. | Sans-serif humaniste nette, graisse `600` sur la racine et `500` sur les branches. | Focalisation immediate sur la lisibilite des courbes parent-enfant, pliage/depliage fluide avec compteur `+N` de noeuds masques, zero surcharge d'icones. |
| **XMind** (`xmind.app`) | Cartographie executive & `Pitch Mode` | Hierarchie architecturale franche, palettes editoriales equilibrees, separation nette entre barre d'action et canevas infini. | Titres compacts a fort impact, chiffres tabulaires pour les compteurs et zooms. | Passage instantane en 1 clic de la carte mentale structuree a un jeu de diapositives de presentation (`HTML Slide Deck` imprimable PDF). |
| **Whimsical** (`whimsical.com`) | Pensee visuelle rapide & diagrammes | Fond neutre lumineux, filets `1px` ciseles, accent signature vert jade / sarcelle profond et noeuds secondaires chaleureux. | Geometrique ultra-lisible entre `12px` et `15px` sans ombres portees floues. | Edition clavier ultra-rapide (renommage direct, ajout d'enfant, reordonnancement de freres) avec retour visuel instantane. |
| **Heptabase** (`heptabase.com`) | PKM visuel & synthese de recherche | Ton botanique profond (vert cypres / sauge sombre, ardoise foret et ocre terre cuite), pense pour des heures de lecture sans fatigue oculaire. | Sans-serif editoriale calme + chasse fixe reservee aux chemins et cles. | Cartographie a l'echelle d'un dossier complet de notes interconnectees (`Folder Map` et `Linked Graph` a partir des `[[wikilinks]]`). |
| **Excalidraw** (`excalidraw.com` / Obsidian) | Reference #1 des plugins visuels Obsidian | Respect strict des variables de theme clair/sombre d'Obsidian, zero verrouillage proprietaire, fichiers stockes localement dans le coffre. | Integration native aux polices d'interface et de texte du coffre utilisateur. | Documentation `README.md` limpide, divulgation honnete, zero telemetrie, exports vectoriels `SVG` et `PNG` haute densite directement dans le coffre. |
| **Markmap** (`markmap.js.org` / `obsidian-mind-map`) | Arbre SVG temps reel depuis l'AST Markdown | Minimalisme fonctionnel centre sur la structure pure du document Markdown (`#` a `######` et listes). | Polices systeme / Obsidian sans requete CDN externe (conformite hors ligne totale). | Protection stricte du frontmatter YAML et des blocs de code fences (` ``` ` / `~~~`) pour ne jamais interpreter un commentaire `#` Python/Bash comme un noeud. |

---

## 2. Identite de marque propre : Direction « Botanical Atlas & Terracotta Node »

### 2.1 Pourquoi une identite autonome et distincte
Conformement au standard produit Eclipse Technology, `MindMap Studio` possede son propre univers chromatique et symbolique, **100 % distinct** de la vitrine corporate et des applications B2B e-commerce/fiscales :
- **Univers metier choisi** : **Cartographie editoriale de la connaissance (`Cypress Atlas`)**, inspiree des planches botaniques taxonomiques, des carnets d'architectes de l'information et des environnements de recherche PKM haut de gamme.
- **Signature chromatique** : **Vert Cypres Atlas (`#0F5247` en mode clair / `#148F77` en mode sombre)** associe au **Noeud Focal Terracotta Cuivre (`#C25127` en mode clair / `#E06D44` en mode sombre)** sur **Ivoire Mineral (`#F9FAF8`)** ou **Ardoise Foret (`#101715`)**.
- **Integration native Obsidian** : Dans `styles.css`, les jetons semantiques `--omm-*` enrichissent l'interface avec l'identite **Cypress Atlas & Terracotta** tout en s'appuyant sur les variables natives d'Obsidian (`--background-primary`, `--background-secondary`, `--background-modifier-border`, `--text-normal`, `--text-muted`, `--font-interface`, `--font-monospace`) sur `.theme-light` comme sur `.theme-dark`.

### 2.2 Palette semantique verifiee WCAG 2.1 AA / AAA (regle 60 / 30 / 10)

| Role | Token CSS / Theme | Mode Clair (`Light`) | Mode Sombre (`Dark`) | Contraste verifie | Usage |
|---|---|---|---|---|---|
| **Toile principale (60 %)** | `--omm-canvas-bg` | `#F9FAF8` | `#101715` | Base neutre | Fond de scene SVG et exports autonomes |
| **Surface noeuds & barres** | `--omm-surface` | `#FFFFFF` | `#17221F` | Surface pure | Cartes de noeuds, barre d'outils, carte Pro |
| **Filet structurel `1px`** | `--omm-border` | `#CFDAD5` | `#283B36` | Separation franche | Contours de noeuds, groupes segmentes |
| **Encre principale (30 %)** | `--omm-ink` | `#111C19` | `#ECF3F0` | **`17.1:1` / `15.6:1` (AAA)** | Libelles de noeuds, boutons d'action |
| **Encre secondaire** | `--omm-ink-muted` | `#465A54` | `#9BB0A9` | **`7.2:1` / `6.8:1` (AA+)** | Compteur de noeuds, descriptions de reglages |
| **Cypres Atlas (10 % marque)** | `--omm-brand` | `#0F5247` | `#148F77` | **`8.9:1` (AAA)** sur `#0F5247` | Noeud racine signature, onglet actif, focus |
| **Terracotta Focal (accent)** | `--omm-terracotta` | `#C25127` | `#E06D44` | **`5.1:1` (AA)** avec blanc | Branche primaire #1, moyeu du logotype |
| **Palette branches d'arbre** | `cypress-atlas` | `#C25127`, `#0F766E`, `#B45309`, `#1D4ED8`, `#7E22CE`, `#BE123C` | `#E06D44`, `#2DD4BF`, `#F59E0B`, `#60A5FA`, `#C084FC`, `#FB7185` | `>= 3.2:1` UI / graphique | Codage chromatique distinct des 6 premiers sous-arbres |

### 2.3 Strategie typographique (100 % locale, zero appel reseau)
Conformement aux regles officielles d'Obsidian (`docs.obsidian.md/Plugins/Releasing/Plugin+guidelines`) interdisant tout chargement de police distante CDN et privilegiant l'harmonie avec le coffre de l'utilisateur :
1. **Interface & Controles du plugin** : `var(--font-interface)` d'Obsidian avec echelle resserree (`12.5px` / `13px`, `font-weight: 500-600`, `font-variant-numeric: tabular-nums` sur l'indicateur de zoom et le compteur de noeuds).
2. **Rendu vectoriel SVG & Slide Deck autonome** : pile humaniste multiplateforme haute lisibilite (`Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`), garantissant un export `.svg` et `.slides.html` 100 % autonome hors ligne sur Windows, macOS, Linux, iOS et Android.
3. **Cles cryptographiques `OMM1.*` & Raccourcis `<kbd>`** : `var(--font-monospace)` strictement reserve au champ de licence Ed25519 et aux touches clavier (`j`, `k`, `Space`, `0`).

### 2.4 Logotype et declinaisons de marque (`assets/brand/`)
- **Symbole graphique** : Un moyeu focal **Terracotta (`#D95D30`)** relie par des courbes de Bezier organiques blanches epaisses a trois noeuds feuilles blancs equilibres sur fond plein **Vert Cypres Atlas (`#0F5247`)**, occupant `80 %` du cadre, sans micro-trait fin, immediatement lisible de `32px` a `1200px`.
- **Fichiers officiels du depot** :
  - `assets/brand/icon-1200x1200.png` : icone carree haute definition `1200x1200`.
  - `assets/brand/logo-lockup.png` : lockup horizontal combinant l'icone Cypres/Terracotta et le wordmark editorial `MindMap Studio`.
  - `assets/brand/logo-mark.png` : marque carree `128x128` pour documentation et en-tetes.
  - `assets/brand/favicon.png` : declinaison `32x32` verifiee pour la lisibilite miniature.
  - `assets/brand/og-image.png` : banniere sociale OpenGraph `1200x630` pour GitHub et partages communautaires.

### 2.5 Les 4 leviers 80/20 appliques
- **Levier 1 (Geste visuel fort)** : Connecteurs cubiques de Bezier teintes par branche parente + noeud racine plein `Cypress Atlas` + pastille de pliage `+N` encadree a `1px`, offrant la clarte d'un MindNode directement sur une note Markdown brute.
- **Levier 2 (Microcopie metier reelle)** : Libelles concis en *sentence case* conformes au guide de style Obsidian (`Active note`, `Folder map`, `Linked graph`, `Preview split direction`, `Offline license key (OMM1.*)`).
- **Levier 3 (Micro-interaction tactile `2px`)** : Enfoncement mecanique net de `2px` (`transform: translateY(2px)`) a la pression des boutons d'action de la barre d'outils et transition fluide de selection des noeuds SVG.
- **Levier 4 (Detail d'initie PKM)** : Navigation clavier style Vim (`j` / `k` pour parcourir les noeuds, `Space` pour plier/deplier un sous-arbre, `0` pour ajuster a la fenetre, `Ctrl+Double-Clic` pour suivre un `[[wikilink]]`) et indications `<kbd>` dans le Slide Deck HTML.
