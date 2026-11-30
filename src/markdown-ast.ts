import type { MindMapNode, ParsedDocumentAst } from "./types";

const HEADING_RE = /^(#{1,6})\s+(.+?)\s*$/;
const LIST_ITEM_RE = /^(\s*)([-*+]|\d+\.)\s+(?:(\[[ xX]\])\s+)?(.+?)\s*$/;
const FENCE_RE = /^\s*(`{3,}|~{3,})/;
const WIKILINK_RE = /\[\[([^\]|#]+)(?:#[^\]|]+)?(?:\|([^\]]+))?\]\]/g;

export function extractWikilinks(text: string): string[] {
  const targets: string[] = [];
  let match: RegExpExecArray | null;
  const regex = new RegExp(WIKILINK_RE.source, "g");
  while ((match = regex.exec(text)) !== null) {
    const target = (match[1] || "").trim();
    if (target && !targets.includes(target)) {
      targets.push(target);
    }
  }
  return targets;
}

export function cleanDisplayLabel(raw: string): string {
  return raw
    .replace(WIKILINK_RE, (_all, target: string, alias?: string) => (alias || target).trim())
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/(\*\*|__)(.*?)\1/g, "$2")
    .replace(/(\*|_)(.*?)\1/g, "$2")
    .replace(/`([^`]+)`/g, "$1")
    .trim();
}

function sanitizeInlineLabel(label: string): string {
  const cleaned = label.replace(/[\r\n]+/g, " ").trim();
  if (!cleaned) {
    throw new Error("Node label cannot be empty.");
  }
  return cleaned;
}

interface FrontmatterSplit {
  frontmatter: string;
  frontmatterLineCount: number;
  frontmatterTitle: string | null;
  lineEnding: "\n" | "\r\n";
  lines: string[];
}

function splitFrontmatterAndLines(markdown: string): FrontmatterSplit {
  const lineEnding: "\n" | "\r\n" = markdown.includes("\r\n") ? "\r\n" : "\n";
  const normalized = markdown.replace(/\r\n/g, "\n");
  const lines = normalized.split("\n");

  let frontmatter = "";
  let frontmatterLineCount = 0;
  let frontmatterTitle: string | null = null;

  if (lines[0] === "---") {
    let closingIdx = -1;
    for (let i = 1; i < lines.length; i++) {
      if (lines[i] === "---" || lines[i] === "...") {
        closingIdx = i;
        break;
      }
    }
    if (closingIdx > 0) {
      frontmatterLineCount = closingIdx + 1;
      const fmLines = lines.slice(0, frontmatterLineCount);
      frontmatter = fmLines.join(lineEnding) + (lines.length > frontmatterLineCount ? lineEnding : "");
      for (const fmLine of fmLines.slice(1, -1)) {
        const titleMatch = /^title:\s*(.+?)\s*$/i.exec(fmLine);
        if (titleMatch) {
          frontmatterTitle = titleMatch[1].replace(/^["']|["']$/g, "").trim() || null;
          break;
        }
      }
    }
  }

  return {
    frontmatter,
    frontmatterLineCount,
    frontmatterTitle,
    lineEnding,
    lines
  };
}

/**
 * Lossless Markdown-to-MindMap AST parser.
 * - Preserves YAML frontmatter lines untouched.
 * - Skips headings/lists inside fenced code blocks (``` or ~~~).
 * - Tracks exact [lineStart, lineEnd) subtree spans for clean bi-directional edits.
 */
export function parseMarkdownToMindMap(
  markdown: string,
  fallbackTitle: string = "Untitled Note"
): ParsedDocumentAst {
  const { frontmatter, frontmatterLineCount, frontmatterTitle, lineEnding, lines } =
    splitFrontmatterAndLines(markdown);

  const rootTitle = frontmatterTitle || fallbackTitle || "Untitled Note";
  const root: MindMapNode = {
    id: "root",
    label: cleanDisplayLabel(rootTitle) || "Untitled Note",
    rawText: rootTitle,
    kind: "root",
    depth: 0,
    lineStart: frontmatterLineCount,
    lineEnd: lines.length,
    wikilinks: [],
    children: []
  };

  const nodeMap = new Map<string, MindMapNode>();
  nodeMap.set(root.id, root);

  let activeFence: string | null = null;
  const headingStack: MindMapNode[] = [];
  let listStack: MindMapNode[] = [];

  for (let i = frontmatterLineCount; i < lines.length; i++) {
    const line = lines[i];

    const fenceMatch = FENCE_RE.exec(line);
    if (fenceMatch) {
      const markerChar = fenceMatch[1][0];
      const markerLen = fenceMatch[1].length;
      if (!activeFence) {
        activeFence = `${markerChar}:${markerLen}`;
      } else {
        const [openChar, openLenStr] = activeFence.split(":");
        if (markerChar === openChar && markerLen >= Number(openLenStr)) {
          activeFence = null;
        }
      }
      continue;
    }
    if (activeFence) {
      continue;
    }

    const headingMatch = HEADING_RE.exec(line);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const rawText = headingMatch[2].trim();

      // If the very first structural element is a single H1 and root came from fallback,
      // promote H1 to be the root label if root still has zero children and no frontmatter title.
      if (
        level === 1 &&
        headingStack.length === 0 &&
        root.children.length === 0 &&
        !frontmatterTitle &&
        root.kind === "root"
      ) {
        root.rawText = rawText;
        root.label = cleanDisplayLabel(rawText) || rawText;
        root.kind = "heading";
        root.headingLevel = 1;
        root.lineStart = i;
        root.wikilinks = extractWikilinks(rawText);
        headingStack.push(root);
        listStack = [];
        continue;
      }

      while (
        headingStack.length > 0 &&
        (headingStack[headingStack.length - 1].headingLevel ?? 0) >= level
      ) {
        const popped = headingStack.pop()!;
        popped.lineEnd = i;
      }
      for (const openList of listStack) {
        openList.lineEnd = i;
      }
      listStack = [];

      const parent = headingStack.length > 0 ? headingStack[headingStack.length - 1] : root;
      const node: MindMapNode = {
        id: `n-L${i}`,
        label: cleanDisplayLabel(rawText) || rawText,
        rawText,
        kind: "heading",
        depth: parent.depth + 1,
        headingLevel: level,
        lineStart: i,
        lineEnd: lines.length,
        wikilinks: extractWikilinks(rawText),
        children: []
      };
      parent.children.push(node);
      nodeMap.set(node.id, node);
      headingStack.push(node);
      continue;
    }

    const listMatch = LIST_ITEM_RE.exec(line);
    if (listMatch) {
      const indentStr = listMatch[1].replace(/\t/g, "  ");
      const indent = indentStr.length;
      const marker = listMatch[2];
      const checkbox = (listMatch[3] as "[ ]" | "[x]" | "[X]" | undefined) ?? null;
      const rawText = listMatch[4].trim();

      while (
        listStack.length > 0 &&
        (listStack[listStack.length - 1].listIndent ?? 0) >= indent
      ) {
        const popped = listStack.pop()!;
        popped.lineEnd = i;
      }

      const parent =
        listStack.length > 0
          ? listStack[listStack.length - 1]
          : headingStack.length > 0
            ? headingStack[headingStack.length - 1]
            : root;

      const prefixBadge = checkbox ? `${checkbox === "[ ]" ? "[ ] " : "[x] "}` : "";
      const node: MindMapNode = {
        id: `n-L${i}`,
        label: `${prefixBadge}${cleanDisplayLabel(rawText) || rawText}`,
        rawText,
        kind: "list",
        depth: parent.depth + 1,
        listIndent: indent,
        listMarker: marker,
        taskCheckbox: checkbox,
        lineStart: i,
        lineEnd: lines.length,
        wikilinks: extractWikilinks(rawText),
        children: []
      };
      parent.children.push(node);
      nodeMap.set(node.id, node);
      listStack.push(node);
      continue;
    }

    // Blank line or normal prose ends open list item spans if unindented prose follows
    if (line.trim() !== "" && listStack.length > 0) {
      const leadingSpaces = /^(\s*)/.exec(line)?.[1].replace(/\t/g, "  ").length ?? 0;
      while (
        listStack.length > 0 &&
        leadingSpaces <= (listStack[listStack.length - 1].listIndent ?? 0)
      ) {
        const popped = listStack.pop()!;
        popped.lineEnd = i;
      }
    }
  }

  const endLine = lines.length;
  for (const openList of listStack) {
    openList.lineEnd = endLine;
  }
  for (const openHeading of headingStack) {
    openHeading.lineEnd = endLine;
  }
  root.lineEnd = endLine;

  // Trim trailing blank lines out of list item lineEnd spans so sibling swaps keep blank separators neat
  const trimListEnds = (node: MindMapNode): void => {
    for (const child of node.children) {
      trimListEnds(child);
    }
    if (node.kind === "list") {
      while (node.lineEnd > node.lineStart + 1 && lines[node.lineEnd - 1].trim() === "") {
        node.lineEnd--;
      }
    }
  };
  trimListEnds(root);

  return {
    frontmatter,
    frontmatterLineCount,
    frontmatterTitle,
    lineEnding,
    lines,
    root,
    nodeMap
  };
}

function findParentOf(root: MindMapNode, targetId: string): MindMapNode | null {
  for (const child of root.children) {
    if (child.id === targetId) {
      return root;
    }
    const found = findParentOf(child, targetId);
    if (found) {
      return found;
    }
  }
  return null;
}

/**
 * Bi-directional Pro Edit 1: Rename any heading, list item, or root H1/frontmatter title
 * without corrupting YAML frontmatter or fenced code blocks.
 */
export function renameMindMapNode(
  markdown: string,
  nodeId: string,
  newLabel: string,
  fallbackTitle: string = "Untitled Note"
): string {
  const cleanNew = sanitizeInlineLabel(newLabel);
  const ast = parseMarkdownToMindMap(markdown, fallbackTitle);
  const target = ast.nodeMap.get(nodeId);
  if (!target) {
    throw new Error(`Mind map node not found: ${nodeId}`);
  }

  const updatedLines = [...ast.lines];

  if (target.id === "root" && target.kind === "root") {
    if (ast.frontmatterLineCount > 0) {
      let replacedTitle = false;
      for (let i = 1; i < ast.frontmatterLineCount - 1; i++) {
        if (/^title:\s*/i.test(updatedLines[i])) {
          updatedLines[i] = `title: "${cleanNew.replace(/"/g, '\\"')}"`;
          replacedTitle = true;
          break;
        }
      }
      if (!replacedTitle) {
        updatedLines.splice(ast.frontmatterLineCount - 1, 0, `title: "${cleanNew.replace(/"/g, '\\"')}"`);
      }
    } else {
      updatedLines.splice(0, 0, `# ${cleanNew}`, "");
    }
    return updatedLines.join(ast.lineEnding);
  }

  if (target.kind === "heading") {
    const hashes = "#".repeat(target.headingLevel ?? 2);
    updatedLines[target.lineStart] = `${hashes} ${cleanNew}`;
  } else if (target.kind === "list") {
    const indent = " ".repeat(target.listIndent ?? 0);
    const marker = target.listMarker ?? "-";
    const checkbox = target.taskCheckbox ? `${target.taskCheckbox} ` : "";
    // If user included leading [ ] or [x] in cleanNew, avoid duplicating
    const strippedNew = checkbox ? cleanNew.replace(/^\[[ xX]\]\s+/, "") : cleanNew;
    updatedLines[target.lineStart] = `${indent}${marker} ${checkbox}${strippedNew}`;
  }

  return updatedLines.join(ast.lineEnding);
}

/**
 * Bi-directional Pro Edit 2: Add a child node under any root, heading, or list item.
 */
export function addChildMindMapNode(
  markdown: string,
  parentNodeId: string,
  childLabel: string,
  fallbackTitle: string = "Untitled Note"
): string {
  const cleanChild = sanitizeInlineLabel(childLabel);
  const ast = parseMarkdownToMindMap(markdown, fallbackTitle);
  const parent = ast.nodeMap.get(parentNodeId);
  if (!parent) {
    throw new Error(`Parent mind map node not found: ${parentNodeId}`);
  }

  const updatedLines = [...ast.lines];
  const insertIdx = parent.lineEnd;

  if (parent.kind === "list") {
    const childIndent = " ".repeat((parent.listIndent ?? 0) + 2);
    updatedLines.splice(insertIdx, 0, `${childIndent}- ${cleanChild}`);
    return updatedLines.join(ast.lineEnding);
  }

  const parentLevel = parent.kind === "heading" ? (parent.headingLevel ?? 1) : 1;
  const hasHeadingChildren = parent.children.some((c) => c.kind === "heading");
  const hasListChildren = parent.children.some((c) => c.kind === "list");

  if (parentLevel < 6 && (hasHeadingChildren || (!hasListChildren && parent.children.length === 0))) {
    const nextHashes = "#".repeat(
      parent.kind === "root" && ast.frontmatterLineCount >= 0 ? 2 : Math.min(6, parentLevel + 1)
    );
    const needsLeadingBlank = insertIdx > 0 && updatedLines[insertIdx - 1]?.trim() !== "";
    const toInsert = needsLeadingBlank ? ["", `${nextHashes} ${cleanChild}`] : [`${nextHashes} ${cleanChild}`];
    updatedLines.splice(insertIdx, 0, ...toInsert);
  } else {
    updatedLines.splice(insertIdx, 0, `- ${cleanChild}`);
  }

  return updatedLines.join(ast.lineEnding);
}

/**
 * Bi-directional Pro Edit 3: Reorder a node (and its entire subtree) up or down among siblings.
 */
export function reorderMindMapNode(
  markdown: string,
  nodeId: string,
  direction: "up" | "down",
  fallbackTitle: string = "Untitled Note"
): string {
  if (nodeId === "root") {
    return markdown;
  }
  const ast = parseMarkdownToMindMap(markdown, fallbackTitle);
  const parent = findParentOf(ast.root, nodeId);
  if (!parent) {
    throw new Error(`Mind map node not found: ${nodeId}`);
  }

  const idx = parent.children.findIndex((c) => c.id === nodeId);
  const swapIdx = direction === "up" ? idx - 1 : idx + 1;
  if (idx < 0 || swapIdx < 0 || swapIdx >= parent.children.length) {
    return markdown;
  }

  const first = direction === "up" ? parent.children[swapIdx] : parent.children[idx];
  const second = direction === "up" ? parent.children[idx] : parent.children[swapIdx];

  const updatedLines = [...ast.lines];
  const firstSlice = updatedLines.slice(first.lineStart, first.lineEnd);
  const betweenSlice = updatedLines.slice(first.lineEnd, second.lineStart);
  const secondSlice = updatedLines.slice(second.lineStart, second.lineEnd);

  updatedLines.splice(
    first.lineStart,
    second.lineEnd - first.lineStart,
    ...secondSlice,
    ...betweenSlice,
    ...firstSlice
  );

  return updatedLines.join(ast.lineEnding);
}

/**
 * Bi-directional Pro Edit 4: Delete a non-root node and its subtree cleanly.
 */
export function deleteMindMapNode(
  markdown: string,
  nodeId: string,
  fallbackTitle: string = "Untitled Note"
): string {
  if (nodeId === "root") {
    throw new Error("Cannot delete the root mind map node.");
  }
  const ast = parseMarkdownToMindMap(markdown, fallbackTitle);
  const target = ast.nodeMap.get(nodeId);
  if (!target) {
    throw new Error(`Mind map node not found: ${nodeId}`);
  }

  const updatedLines = [...ast.lines];
  updatedLines.splice(target.lineStart, target.lineEnd - target.lineStart);
  return updatedLines.join(ast.lineEnding);
}
