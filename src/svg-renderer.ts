import type {
  LayoutLink,
  LayoutNode,
  MindMapLayout,
  MindMapNode,
  MindMapPaletteId
} from "./types";

export interface PaletteThemeColors {
  bg: string;
  surface: string;
  rootFill: string;
  rootText: string;
  text: string;
  mutedText: string;
  nodeBorder: string;
  branches: string[];
}

export const PALETTES: Record<
  MindMapPaletteId,
  { label: string; dark: PaletteThemeColors; light: PaletteThemeColors }
> = {
  "cypress-atlas": {
    label: "Cypress Atlas",
    dark: {
      bg: "#101715",
      surface: "#17221F",
      rootFill: "#0F5247",
      rootText: "#FFFFFF",
      text: "#ECF3F0",
      mutedText: "#9BB0A9",
      nodeBorder: "#283B36",
      branches: ["#E06D44", "#2DD4BF", "#F59E0B", "#60A5FA", "#C084FC", "#FB7185"]
    },
    light: {
      bg: "#F9FAF8",
      surface: "#FFFFFF",
      rootFill: "#0F5247",
      rootText: "#FFFFFF",
      text: "#111C19",
      mutedText: "#465A54",
      nodeBorder: "#CFDAD5",
      branches: ["#C25127", "#0F766E", "#B45309", "#1D4ED8", "#7E22CE", "#BE123C"]
    }
  },
  "obsidian-emerald": {
    label: "Botanical Jade",
    dark: {
      bg: "#0D1512",
      surface: "#15231E",
      rootFill: "#059669",
      rootText: "#FFFFFF",
      text: "#ECFDF5",
      mutedText: "#9CA3AF",
      nodeBorder: "#233D34",
      branches: ["#10B981", "#2DD4BF", "#60A5FA", "#FBBF24", "#A78BFA", "#F472B6"]
    },
    light: {
      bg: "#F6FBF9",
      surface: "#FFFFFF",
      rootFill: "#047857",
      rootText: "#FFFFFF",
      text: "#064E3B",
      mutedText: "#4B5563",
      nodeBorder: "#CBD5E1",
      branches: ["#059669", "#0D9488", "#2563EB", "#D97706", "#7C3AED", "#DB2777"]
    }
  },
  "nordic-slate": {
    label: "Nordic Slate",
    dark: {
      bg: "#111827",
      surface: "#1F2937",
      rootFill: "#334155",
      rootText: "#F8FAFC",
      text: "#F3F4F6",
      mutedText: "#9CA3AF",
      nodeBorder: "#374151",
      branches: ["#60A5FA", "#38BDF8", "#34D399", "#FBBF24", "#F87171", "#A78BFA"]
    },
    light: {
      bg: "#F9FAFB",
      surface: "#FFFFFF",
      rootFill: "#1E293B",
      rootText: "#FFFFFF",
      text: "#111827",
      mutedText: "#4B5563",
      nodeBorder: "#D1D5DB",
      branches: ["#2563EB", "#0284C7", "#059669", "#D97706", "#DC2626", "#7C3AED"]
    }
  },
  "amber-sand": {
    label: "Terracotta Editorial",
    dark: {
      bg: "#17130E",
      surface: "#241E16",
      rootFill: "#B45309",
      rootText: "#FFFFFF",
      text: "#FEF3C7",
      mutedText: "#D6D3D1",
      nodeBorder: "#443828",
      branches: ["#F59E0B", "#FB923C", "#34D399", "#38BDF8", "#A78BFA", "#F43F5E"]
    },
    light: {
      bg: "#FFFBEB",
      surface: "#FFFFFF",
      rootFill: "#B45309",
      rootText: "#FFFFFF",
      text: "#292524",
      mutedText: "#57534E",
      nodeBorder: "#E7E5E4",
      branches: ["#B45309", "#C2410C", "#15803D", "#0369A1", "#6D28D9", "#BE123C"]
    }
  },
  "monochrome-print": {
    label: "Monochrome Print",
    dark: {
      bg: "#09090B",
      surface: "#18181B",
      rootFill: "#FAFAFA",
      rootText: "#09090B",
      text: "#F4F4F5",
      mutedText: "#A1A1AA",
      nodeBorder: "#3F3F46",
      branches: ["#E4E4E7", "#D4D4D8", "#A1A1AA", "#E4E4E7", "#D4D4D8", "#A1A1AA"]
    },
    light: {
      bg: "#FFFFFF",
      surface: "#FAFAFA",
      rootFill: "#18181B",
      rootText: "#FFFFFF",
      text: "#09090B",
      mutedText: "#52525B",
      nodeBorder: "#D4D4D8",
      branches: ["#18181B", "#27272A", "#3F3F46", "#18181B", "#27272A", "#3F3F46"]
    }
  },
  "eclipse-indigo": {
    label: "Cobalt Blueprint",
    dark: {
      bg: "#0F172A",
      surface: "#1E293B",
      rootFill: "#1D4ED8",
      rootText: "#FFFFFF",
      text: "#F1F5F9",
      mutedText: "#94A3B8",
      nodeBorder: "#334155",
      branches: ["#38BDF8", "#34D399", "#F59E0B", "#FB7185", "#A78BFA", "#2DD4BF"]
    },
    light: {
      bg: "#F8FAFC",
      surface: "#FFFFFF",
      rootFill: "#1D4ED8",
      rootText: "#FFFFFF",
      text: "#0F172A",
      mutedText: "#475569",
      nodeBorder: "#CBD5E1",
      branches: ["#1D4ED8", "#0284C7", "#059669", "#D97706", "#DB2777", "#7C3AED"]
    }
  }
};

export interface LayoutOptions {
  spacingHorizontal?: number;
  spacingVertical?: number;
  nodeMaxChars?: number;
  collapsedIds?: Set<string>;
  palette?: MindMapPaletteId;
  darkMode?: boolean;
  padding?: number;
}

export function escapeXml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export function truncateNodeLabel(label: string, maxChars: number): string {
  const clean = label.replace(/\s+/g, " ").trim();
  if (clean.length <= maxChars) {
    return clean;
  }
  return `${clean.slice(0, Math.max(12, maxChars - 3)).trimEnd()}...`;
}

function countAllDescendants(node: MindMapNode): number {
  let count = 0;
  for (const child of node.children) {
    count += 1 + countAllDescendants(child);
  }
  return count;
}

function estimateNodeSize(
  label: string,
  depth: number,
  hasBadge: boolean
): { width: number; height: number } {
  const charWidth = depth === 0 ? 8.4 : 7.4;
  const horizontalPad = depth === 0 ? 34 : 24;
  const badgeExtra = hasBadge ? 34 : 0;
  const width = Math.max(96, Math.min(420, Math.ceil(label.length * charWidth + horizontalPad + badgeExtra)));
  const height = depth === 0 ? 42 : 34;
  return { width, height };
}

/**
 * Pure deterministic hierarchical Mind Map layout engine.
 * Guarantees zero vertical sibling overlap and smooth cubic Bezier branch connectors.
 */
export function computeMindMapLayout(
  root: MindMapNode,
  options: LayoutOptions = {}
): MindMapLayout {
  const spacingH = Math.max(36, options.spacingHorizontal ?? 76);
  const spacingV = Math.max(8, options.spacingVertical ?? 14);
  const maxChars = Math.max(18, options.nodeMaxChars ?? 54);
  const collapsed = options.collapsedIds ?? new Set<string>();
  const paletteId = options.palette ?? "cypress-atlas";
  const isDark = options.darkMode ?? true;
  const pad = Math.max(24, options.padding ?? 40);

  const theme = PALETTES[paletteId]?.[isDark ? "dark" : "light"] ?? PALETTES["cypress-atlas"].dark;

  interface TempNode {
    node: MindMapNode;
    displayLabel: string;
    width: number;
    height: number;
    subtreeHeight: number;
    x: number;
    y: number;
    color: string;
    isCollapsed: boolean;
    hiddenCount: number;
    parentId: string | null;
    children: TempNode[];
  }

  const buildTemp = (
    node: MindMapNode,
    parentId: string | null,
    branchIndex: number,
    inheritedColor: string
  ): TempNode => {
    const isRoot = parentId === null;
    const branchColor = isRoot
      ? theme.rootFill
      : node.depth === 1
        ? theme.branches[branchIndex % theme.branches.length]
        : inheritedColor;

    const isNodeCollapsed = !isRoot && collapsed.has(node.id) && node.children.length > 0;
    const hiddenCount = isNodeCollapsed ? countAllDescendants(node) : 0;
    const displayLabel = truncateNodeLabel(node.label, maxChars);
    const { width, height } = estimateNodeSize(displayLabel, node.depth, hiddenCount > 0);

    const visibleChildren = isNodeCollapsed
      ? []
      : node.children.map((child, idx) =>
          buildTemp(child, node.id, node.depth === 0 ? idx : branchIndex, branchColor)
        );

    let subtreeHeight = height;
    if (visibleChildren.length > 0) {
      const childrenSpan =
        visibleChildren.reduce((acc, c) => acc + c.subtreeHeight, 0) +
        spacingV * (visibleChildren.length - 1);
      subtreeHeight = Math.max(height, childrenSpan);
    }

    return {
      node,
      displayLabel,
      width,
      height,
      subtreeHeight,
      x: 0,
      y: 0,
      color: branchColor,
      isCollapsed: isNodeCollapsed,
      hiddenCount,
      parentId,
      children: visibleChildren
    };
  };

  const tempRoot = buildTemp(root, null, 0, theme.rootFill);

  const assignCoordinates = (t: TempNode, leftX: number, topY: number): void => {
    t.x = leftX;
    t.y = topY + (t.subtreeHeight - t.height) / 2;

    if (t.children.length === 0) {
      return;
    }

    const childrenTotal =
      t.children.reduce((acc, c) => acc + c.subtreeHeight, 0) +
      spacingV * (t.children.length - 1);
    let cursorY = topY + (t.subtreeHeight - childrenTotal) / 2;
    const childLeftX = leftX + t.width + spacingH;

    for (const child of t.children) {
      assignCoordinates(child, childLeftX, cursorY);
      cursorY += child.subtreeHeight + spacingV;
    }
  };

  assignCoordinates(tempRoot, pad, pad);

  const flatNodes: LayoutNode[] = [];
  const links: LayoutLink[] = [];
  let maxRight = 0;
  let maxBottom = 0;

  const finalize = (t: TempNode): LayoutNode => {
    const finalizedChildren = t.children.map(finalize);
    const layoutNode: LayoutNode = {
      id: t.node.id,
      node: {
        ...t.node,
        label: t.displayLabel
      },
      x: Math.round(t.x * 100) / 100,
      y: Math.round(t.y * 100) / 100,
      width: t.width,
      height: t.height,
      color: t.color,
      collapsed: t.isCollapsed,
      hiddenDescendantCount: t.hiddenCount,
      parentId: t.parentId,
      children: finalizedChildren
    };
    flatNodes.push(layoutNode);
    maxRight = Math.max(maxRight, layoutNode.x + layoutNode.width);
    maxBottom = Math.max(maxBottom, layoutNode.y + layoutNode.height);

    const startX = layoutNode.x + layoutNode.width;
    const startY = layoutNode.y + layoutNode.height / 2;

    for (const childLayout of finalizedChildren) {
      const endX = childLayout.x;
      const endY = childLayout.y + childLayout.height / 2;
      const dx = Math.max(24, (endX - startX) * 0.5);
      const pathD = `M ${startX.toFixed(1)} ${startY.toFixed(1)} C ${(startX + dx).toFixed(1)} ${startY.toFixed(1)}, ${(endX - dx).toFixed(1)} ${endY.toFixed(1)}, ${endX.toFixed(1)} ${endY.toFixed(1)}`;
      links.push({
        fromId: layoutNode.id,
        toId: childLayout.id,
        pathD,
        color: childLayout.color
      });
    }

    return layoutNode;
  };

  const rootLayout = finalize(tempRoot);

  return {
    root: rootLayout,
    nodes: flatNodes,
    links,
    totalWidth: Math.ceil(maxRight + pad),
    totalHeight: Math.ceil(maxBottom + pad)
  };
}

export interface RenderSvgOptions {
  palette?: MindMapPaletteId;
  darkMode?: boolean;
  selectedNodeId?: string | null;
  includeBackground?: boolean;
}

/**
 * Pure XML-safe SVG 1.1 string generator for both Obsidian DOM rendering and Pro vector export.
 */
export function renderMindMapSvgString(
  layout: MindMapLayout,
  options: RenderSvgOptions = {}
): string {
  const paletteId = options.palette ?? "cypress-atlas";
  const isDark = options.darkMode ?? true;
  const selectedId = options.selectedNodeId ?? null;
  const includeBg = options.includeBackground ?? true;
  const theme = PALETTES[paletteId]?.[isDark ? "dark" : "light"] ?? PALETTES["cypress-atlas"].dark;

  const w = Math.max(320, layout.totalWidth);
  const h = Math.max(200, layout.totalHeight);

  const parts: string[] = [];
  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${escapeXml(layout.root.node.label)}">`
  );
  parts.push(
    `<style>` +
      `.omm-node { cursor: pointer; font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; }` +
      `.omm-node-rect { transition: stroke-width 0.14s ease; }` +
      `.omm-node.is-selected .omm-node-rect { stroke-width: 2.5px; filter: drop-shadow(0 2px 6px rgba(15,82,71,0.28)); }` +
      `.omm-label { font-size: 13px; font-weight: 500; dominant-baseline: central; user-select: none; }` +
      `.omm-root-label { font-size: 14.5px; font-weight: 600; dominant-baseline: central; user-select: none; }` +
      `.omm-badge { font-size: 10.5px; font-weight: 600; dominant-baseline: central; }` +
      `</style>`
  );

  if (includeBg) {
    parts.push(`<rect x="0" y="0" width="${w}" height="${h}" fill="${theme.bg}" rx="8" />`);
  }

  parts.push(`<g class="omm-links" fill="none">`);
  for (const link of layout.links) {
    parts.push(
      `<path d="${link.pathD}" stroke="${link.color}" stroke-width="2" stroke-linecap="round" stroke-opacity="0.82" />`
    );
  }
  parts.push(`</g>`);

  parts.push(`<g class="omm-nodes">`);
  for (const n of layout.nodes) {
    const isRoot = n.parentId === null;
    const isSelected = selectedId !== null && n.id === selectedId;
    const fill = isRoot ? theme.rootFill : theme.surface;
    const stroke = isSelected ? theme.rootFill : isRoot ? theme.rootFill : n.color;
    const strokeWidth = isSelected ? "2.5" : isRoot ? "1.8" : "1.4";
    const textColor = isRoot ? theme.rootText : theme.text;
    const rx = isRoot ? 10 : 8;
    const noteAttr = n.node.notePath ? ` data-note-path="${escapeXml(n.node.notePath)}"` : "";
    const wikilinkAttr =
      n.node.wikilinks.length > 0 ? ` data-wikilink="${escapeXml(n.node.wikilinks[0])}"` : "";

    parts.push(
      `<g class="omm-node${isSelected ? " is-selected" : ""}" data-node-id="${escapeXml(n.id)}"${noteAttr}${wikilinkAttr} transform="translate(${n.x}, ${n.y})">`
    );
    parts.push(
      `<rect class="omm-node-rect" x="0" y="0" width="${n.width}" height="${n.height}" rx="${rx}" fill="${fill}" stroke="${stroke}" stroke-width="${strokeWidth}" />`
    );
    if (!isRoot) {
      parts.push(
        `<circle cx="10" cy="${(n.height / 2).toFixed(1)}" r="3.2" fill="${n.color}" />`
      );
    }

    const textX = isRoot ? 16 : 20;
    const textClass = isRoot ? "omm-root-label" : "omm-label";
    parts.push(
      `<text class="${textClass}" x="${textX}" y="${(n.height / 2).toFixed(1)}" fill="${textColor}">${escapeXml(n.node.label)}</text>`
    );

    if (n.hiddenDescendantCount > 0) {
      const badgeW = 26;
      const badgeH = 18;
      const badgeX = n.width - badgeW - 6;
      const badgeY = (n.height - badgeH) / 2;
      parts.push(
        `<rect x="${badgeX}" y="${badgeY.toFixed(1)}" width="${badgeW}" height="${badgeH}" rx="9" fill="${n.color}" fill-opacity="0.18" stroke="${n.color}" stroke-width="1" />`
      );
      parts.push(
        `<text class="omm-badge" x="${(badgeX + badgeW / 2).toFixed(1)}" y="${(n.height / 2).toFixed(1)}" text-anchor="middle" fill="${textColor}">+${n.hiddenDescendantCount}</text>`
      );
    }

    parts.push(`</g>`);
  }
  parts.push(`</g>`);
  parts.push(`</svg>`);

  return parts.join("");
}
