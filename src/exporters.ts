import {
  PALETTES,
  computeMindMapLayout,
  escapeXml,
  renderMindMapSvgString
} from "./svg-renderer";
import type { MindMapNode, MindMapPaletteId } from "./types";

export interface ExportOptions {
  palette?: MindMapPaletteId;
  darkMode?: boolean;
  spacingHorizontal?: number;
  spacingVertical?: number;
  nodeMaxChars?: number;
  scale?: 2 | 3 | 4;
}

/**
 * Pro Export 1: High-definition standalone SVG 1.1 vector file (watermark-free).
 */
export function exportStandaloneSvg(root: MindMapNode, options: ExportOptions = {}): string {
  const layout = computeMindMapLayout(root, {
    spacingHorizontal: options.spacingHorizontal ?? 76,
    spacingVertical: options.spacingVertical ?? 14,
    nodeMaxChars: options.nodeMaxChars ?? 60,
    palette: options.palette ?? "cypress-atlas",
    darkMode: options.darkMode ?? false,
    padding: 48
  });

  const body = renderMindMapSvgString(layout, {
    palette: options.palette ?? "cypress-atlas",
    darkMode: options.darkMode ?? false,
    includeBackground: true
  });

  return `<?xml version="1.0" encoding="UTF-8"?>\n${body}\n`;
}

function sanitizeMermaidLabel(label: string): string {
  const cleaned = label
    .replace(/[\r\n]+/g, " ")
    .replace(/"/g, "'")
    .replace(/[()[\]{}]/g, "")
    .trim();
  return cleaned || "Item";
}

/**
 * Pro Export 2: Valid Mermaid `mindmap` diagram definition.
 */
export function exportMermaidMindmap(root: MindMapNode): string {
  const lines: string[] = ["mindmap"];
  const rootLabel = sanitizeMermaidLabel(root.label);
  lines.push(`  root(("${rootLabel}"))`);

  const visit = (node: MindMapNode, level: number): void => {
    const indent = "  ".repeat(level);
    for (const child of node.children) {
      const safe = sanitizeMermaidLabel(child.label);
      lines.push(`${indent}"${safe}"`);
      if (child.children.length > 0) {
        visit(child, level + 1);
      }
    }
  };

  visit(root, 2);
  return `${lines.join("\n")}\n`;
}

export function buildSvgDataUri(svgMarkup: string): string {
  const utf8Bytes = new TextEncoder().encode(svgMarkup);
  let binary = "";
  for (let i = 0; i < utf8Bytes.length; i++) {
    binary += String.fromCharCode(utf8Bytes[i]);
  }
  const b64 = btoa(binary);
  return `data:image/svg+xml;base64,${b64}`;
}

/**
 * Pro Export 3: High-DPI PNG rasterizer (2x / 3x / 4x Retina, watermark-free) inside Obsidian.
 */
export async function rasterizeMindMapPngBytes(
  root: MindMapNode,
  options: ExportOptions = {}
): Promise<Uint8Array> {
  const scale = options.scale ?? 3;
  const layout = computeMindMapLayout(root, {
    spacingHorizontal: options.spacingHorizontal ?? 76,
    spacingVertical: options.spacingVertical ?? 14,
    nodeMaxChars: options.nodeMaxChars ?? 60,
    palette: options.palette ?? "cypress-atlas",
    darkMode: options.darkMode ?? false,
    padding: 48
  });

  const svg = renderMindMapSvgString(layout, {
    palette: options.palette ?? "cypress-atlas",
    darkMode: options.darkMode ?? false,
    includeBackground: true
  });

  if (typeof document === "undefined" || typeof Image === "undefined") {
    throw new Error("DOM Canvas is required to rasterize PNG images.");
  }

  const dataUri = buildSvgDataUri(svg);
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(layout.totalWidth * scale);
  canvas.height = Math.ceil(layout.totalHeight * scale);

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("2D Canvas context unavailable.");
  }

  await new Promise<void>((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      ctx.scale(scale, scale);
      ctx.drawImage(img, 0, 0);
      resolve();
    };
    img.onerror = () => reject(new Error("Failed to decode Mind Map SVG for PNG export."));
    img.src = dataUri;
  });

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => {
      if (b) {
        resolve(b);
      } else {
        reject(new Error("Canvas PNG encoding failed."));
      }
    }, "image/png");
  });

  const ab = await blob.arrayBuffer();
  return new Uint8Array(ab);
}

/**
 * Pro Export 4: Standalone responsive HTML Slide Deck (watermark-free, v3.5 compliant,
 * custom controls only, zero border-left >= 2px, zero U+2013/U+2014, keyboard navigation + print-to-PDF).
 */
export function exportHtmlSlideDeck(root: MindMapNode, options: ExportOptions = {}): string {
  const paletteId = options.palette ?? "cypress-atlas";
  const isDark = options.darkMode ?? true;
  const theme = PALETTES[paletteId]?.[isDark ? "dark" : "light"] ?? PALETTES["cypress-atlas"].dark;

  const layout = computeMindMapLayout(root, {
    spacingHorizontal: options.spacingHorizontal ?? 72,
    spacingVertical: options.spacingVertical ?? 12,
    nodeMaxChars: 56,
    palette: paletteId,
    darkMode: isDark,
    padding: 36
  });

  const embeddedSvg = renderMindMapSvgString(layout, {
    palette: paletteId,
    darkMode: isDark,
    includeBackground: false
  });

  const sections = root.children.length > 0 ? root.children : [];
  const totalSlides = 2 + sections.length;

  const slideCards: string[] = [];

  // Slide 1: Executive Cover
  slideCards.push(
    `<section class="omm-slide is-active" data-slide-index="0">` +
      `<div class="omm-slide-inner omm-cover">` +
      `<div class="omm-pill">${sections.length} main branch${sections.length === 1 ? "" : "es"}</div>` +
      `<h1>${escapeXml(root.label)}</h1>` +
      `<p class="omm-subtitle">Structured presentation generated from your Obsidian vault with MindMap Studio.</p>` +
      `<div class="omm-kbd-hint">Use <kbd>ArrowLeft</kbd> and <kbd>ArrowRight</kbd> to navigate, or print to PDF (<kbd>Ctrl+P</kbd>).</div>` +
      `</div>` +
      `<footer class="omm-slide-footer"><span>${escapeXml(root.label)}</span><span>1 / ${totalSlides}</span></footer>` +
      `</section>`
  );

  // Slide 2: Full Mind Map Overview
  slideCards.push(
    `<section class="omm-slide" data-slide-index="1">` +
      `<div class="omm-slide-inner">` +
      `<h2>Visual Architecture Overview</h2>` +
      `<div class="omm-svg-stage">${embeddedSvg}</div>` +
      `</div>` +
      `<footer class="omm-slide-footer"><span>${escapeXml(root.label)}</span><span>2 / ${totalSlides}</span></footer>` +
      `</section>`
  );

  // Slide 3..N: One focused slide per top-level branch
  sections.forEach((branch, idx) => {
    const slideNum = idx + 3;
    const accent = theme.branches[idx % theme.branches.length];
    const itemsHtml =
      branch.children.length > 0
        ? `<ul class="omm-branch-list">` +
          branch.children
            .slice(0, 8)
            .map((child) => {
              const subItems =
                child.children.length > 0
                  ? `<div class="omm-subitems">${child.children
                      .slice(0, 4)
                      .map((sc) => escapeXml(sc.label))
                      .join(" · ")}</div>`
                  : "";
              return (
                `<li>` +
                `<span class="omm-dot" style="background:${accent};"></span>` +
                `<div class="omm-item-body"><strong>${escapeXml(child.label)}</strong>${subItems}</div>` +
                `</li>`
              );
            })
            .join("") +
          `</ul>`
        : `<p class="omm-empty-branch">Core milestone in ${escapeXml(root.label)}.</p>`;

    slideCards.push(
      `<section class="omm-slide" data-slide-index="${idx + 2}">` +
        `<div class="omm-slide-inner">` +
        `<div class="omm-branch-header">` +
        `<span class="omm-step-chip" style="background:${accent};color:#FFFFFF;">${idx + 1}</span>` +
        `<h2>${escapeXml(branch.label)}</h2>` +
        `</div>` +
        itemsHtml +
        `</div>` +
        `<footer class="omm-slide-footer"><span>${escapeXml(root.label)}</span><span>${slideNum} / ${totalSlides}</span></footer>` +
        `</section>`
    );
  });

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${escapeXml(root.label)} - Slides</title>
<style>
  *, *::before, *::after { box-sizing: border-box; }
  html, body {
    margin: 0;
    padding: 0;
    background: ${theme.bg};
    color: ${theme.text};
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Inter, sans-serif;
    height: 100%;
  }
  .omm-deck {
    min-height: 100vh;
    display: flex;
    flex-direction: column;
    justify-content: center;
    align-items: center;
    padding: 24px;
  }
  .omm-slide {
    display: none;
    width: 100%;
    max-width: 1080px;
    min-height: 600px;
    background: ${theme.surface};
    border: 1px solid ${theme.nodeBorder};
    border-radius: 16px;
    padding: 48px 56px 32px;
    flex-direction: column;
    justify-content: space-between;
    box-shadow: 0 20px 50px rgba(0, 0, 0, 0.22);
  }
  .omm-slide.is-active { display: flex; }
  .omm-cover {
    margin: auto 0;
    display: flex;
    flex-direction: column;
    gap: 18px;
  }
  .omm-pill {
    align-self: flex-start;
    padding: 5px 12px;
    border-radius: 999px;
    background: ${theme.rootFill};
    color: ${theme.rootText};
    font-size: 12.5px;
    font-weight: 600;
  }
  h1 {
    margin: 0;
    font-size: clamp(28px, 4vw, 46px);
    line-height: 1.15;
    letter-spacing: -0.02em;
  }
  h2 {
    margin: 0;
    font-size: clamp(22px, 2.8vw, 32px);
    line-height: 1.25;
  }
  .omm-subtitle {
    margin: 0;
    font-size: 18px;
    color: ${theme.mutedText};
    max-width: 680px;
    line-height: 1.5;
  }
  .omm-kbd-hint {
    margin-top: 12px;
    font-size: 13.5px;
    color: ${theme.mutedText};
  }
  kbd {
    display: inline-block;
    padding: 2px 7px;
    border-radius: 5px;
    border: 1px solid ${theme.nodeBorder};
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 12px;
  }
  .omm-svg-stage {
    margin-top: 20px;
    width: 100%;
    max-height: 430px;
    overflow: auto;
    display: flex;
    justify-content: center;
    align-items: center;
  }
  .omm-svg-stage svg {
    max-width: 100%;
    height: auto;
  }
  .omm-branch-header {
    display: flex;
    align-items: center;
    gap: 14px;
    margin-bottom: 24px;
  }
  .omm-step-chip {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 32px;
    height: 32px;
    border-radius: 8px;
    font-weight: 700;
    font-size: 15px;
    flex-shrink: 0;
  }
  .omm-branch-list {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
    gap: 14px;
  }
  .omm-branch-list li {
    display: flex;
    align-items: flex-start;
    gap: 12px;
    padding: 14px 16px;
    border-radius: 10px;
    border: 1px solid ${theme.nodeBorder};
    background: ${theme.bg};
  }
  .omm-dot {
    width: 8px;
    height: 8px;
    border-radius: 999px;
    margin-top: 7px;
    flex-shrink: 0;
  }
  .omm-item-body strong {
    display: block;
    font-size: 16px;
    line-height: 1.4;
  }
  .omm-subitems {
    margin-top: 5px;
    font-size: 13.5px;
    color: ${theme.mutedText};
    line-height: 1.45;
  }
  .omm-slide-footer {
    margin-top: 28px;
    padding-top: 14px;
    border-top: 1px solid ${theme.nodeBorder};
    display: flex;
    justify-content: space-between;
    font-size: 13px;
    color: ${theme.mutedText};
  }
  .omm-controls {
    margin-top: 16px;
    display: flex;
    gap: 10px;
  }
  .omm-btn {
    height: 34px;
    padding: 0 14px;
    border-radius: 8px;
    border: 1px solid ${theme.nodeBorder};
    background: ${theme.surface};
    color: ${theme.text};
    font-size: 13.5px;
    font-weight: 500;
    cursor: pointer;
  }
  @media print {
    .omm-deck { display: block; padding: 0; }
    .omm-controls { display: none; }
    .omm-slide {
      display: flex !important;
      page-break-after: always;
      box-shadow: none;
      margin: 0 0 16px;
      min-height: 92vh;
    }
  }
</style>
</head>
<body>
<main class="omm-deck">
  ${slideCards.join("\n  ")}
  <div class="omm-controls" role="navigation" aria-label="Slide controls">
    <button type="button" class="omm-btn" id="omm-prev">Previous</button>
    <button type="button" class="omm-btn" id="omm-next">Next</button>
  </div>
</main>
<script>
(function () {
  var slides = Array.prototype.slice.call(document.querySelectorAll(".omm-slide"));
  var idx = 0;
  function show(next) {
    idx = (next + slides.length) % slides.length;
    for (var i = 0; i < slides.length; i++) {
      slides[i].classList.toggle("is-active", i === idx);
    }
  }
  document.getElementById("omm-prev").addEventListener("click", function () { show(idx - 1); });
  document.getElementById("omm-next").addEventListener("click", function () { show(idx + 1); });
  document.addEventListener("keydown", function (e) {
    if (e.key === "ArrowRight" || e.key === " " || e.key === "PageDown") {
      e.preventDefault();
      show(idx + 1);
    } else if (e.key === "ArrowLeft" || e.key === "PageUp") {
      e.preventDefault();
      show(idx - 1);
    }
  });
})();
</script>
</body>
</html>
`;
}
