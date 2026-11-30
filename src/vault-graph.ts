import { extractWikilinks, parseMarkdownToMindMap } from "./markdown-ast";
import type { MindMapNode, VaultNoteInput } from "./types";

export interface FolderMindMapOptions {
  maxHeadingDepth?: number;
  includeListItems?: boolean;
}

function normalizeFolderPrefix(folderPath: string): string {
  const cleaned = folderPath.replace(/\\/g, "/").replace(/^\/+|\/+$/g, "");
  return cleaned;
}

function cloneSubtreeForVault(
  node: MindMapNode,
  notePath: string,
  depthOffset: number,
  options: Required<FolderMindMapOptions>
): MindMapNode[] {
  const result: MindMapNode[] = [];
  for (const child of node.children) {
    if (child.kind === "list" && !options.includeListItems) {
      continue;
    }
    if (child.kind === "heading" && (child.headingLevel ?? 1) > options.maxHeadingDepth) {
      continue;
    }
    const newDepth = child.depth + depthOffset;
    const mapped: MindMapNode = {
      ...child,
      id: `vault:${notePath}:${child.id}`,
      depth: newDepth,
      notePath,
      children: cloneSubtreeForVault(child, notePath, depthOffset, options)
    };
    result.push(mapped);
  }
  return result;
}

/**
 * Pro Feature 1A: Build a unified hierarchical Mind Map for an entire Obsidian folder
 * (nested subfolders -> notes -> headings/items), sorted deterministically.
 */
export function buildFolderMindMap(
  folderPath: string,
  notes: VaultNoteInput[],
  options: FolderMindMapOptions = {}
): MindMapNode {
  const opts: Required<FolderMindMapOptions> = {
    maxHeadingDepth: options.maxHeadingDepth ?? 3,
    includeListItems: options.includeListItems ?? false
  };

  const prefix = normalizeFolderPrefix(folderPath);
  const rootLabel = prefix ? prefix.split("/").pop() || prefix : "Vault Overview";

  const scopedNotes = notes
    .map((n) => ({
      ...n,
      path: n.path.replace(/\\/g, "/").replace(/^\/+/, "")
    }))
    .filter((n) => {
      if (!prefix) {
        return true;
      }
      return n.path === prefix || n.path.startsWith(`${prefix}/`);
    })
    .sort((a, b) => a.path.localeCompare(b.path));

  const root: MindMapNode = {
    id: `folder:${prefix || "root"}`,
    label: `${rootLabel} (${scopedNotes.length} note${scopedNotes.length === 1 ? "" : "s"})`,
    rawText: rootLabel,
    kind: "folder",
    depth: 0,
    lineStart: 0,
    lineEnd: 0,
    wikilinks: [],
    children: []
  };

  const folderNodes = new Map<string, MindMapNode>();
  folderNodes.set(prefix, root);

  const ensureFolderNode = (relFolder: string): MindMapNode => {
    const fullPath = prefix ? (relFolder ? `${prefix}/${relFolder}` : prefix) : relFolder;
    const existing = folderNodes.get(fullPath);
    if (existing) {
      return existing;
    }
    const segments = relFolder.split("/").filter(Boolean);
    const parentRel = segments.slice(0, -1).join("/");
    const parentNode = ensureFolderNode(parentRel);
    const folderName = segments[segments.length - 1] || fullPath;
    const created: MindMapNode = {
      id: `folder:${fullPath}`,
      label: folderName,
      rawText: folderName,
      kind: "folder",
      depth: parentNode.depth + 1,
      lineStart: 0,
      lineEnd: 0,
      wikilinks: [],
      children: []
    };
    parentNode.children.push(created);
    folderNodes.set(fullPath, created);
    return created;
  };

  for (const note of scopedNotes) {
    const relativePath = prefix ? note.path.slice(prefix.length).replace(/^\/+/, "") : note.path;
    const slashIdx = relativePath.lastIndexOf("/");
    const relFolder = slashIdx >= 0 ? relativePath.slice(0, slashIdx) : "";
    const parentFolder = ensureFolderNode(relFolder);

    const parsed = parseMarkdownToMindMap(note.content, note.basename);
    const noteLabel = parsed.frontmatterTitle || note.basename;
    const noteNode: MindMapNode = {
      id: `note:${note.path}`,
      label: noteLabel,
      rawText: noteLabel,
      kind: "note",
      depth: parentFolder.depth + 1,
      lineStart: 0,
      lineEnd: parsed.lines.length,
      wikilinks: [note.path.replace(/\.md$/i, "")],
      notePath: note.path,
      children: []
    };

    noteNode.children = cloneSubtreeForVault(parsed.root, note.path, noteNode.depth, opts);
    parentFolder.children.push(noteNode);
  }

  return root;
}

function extractNonFencedWikilinks(markdown: string): string[] {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const cleanLines: string[] = [];
  let inFence = false;
  for (const ln of lines) {
    if (/^\s*(`{3,}|~{3,})/.test(ln)) {
      inFence = !inFence;
      continue;
    }
    if (!inFence) {
      cleanLines.push(ln);
    }
  }
  return extractWikilinks(cleanLines.join("\n"));
}

/**
 * Pro Feature 1B: Build a multi-note linked knowledge graph Mind Map starting from an active note,
 * following [[wikilinks]] up to maxDepth with deterministic cycle protection.
 */
export function buildLinkedNotesMindMap(
  entryPath: string,
  notes: VaultNoteInput[],
  maxDepth: number = 2
): MindMapNode {
  const normalizedNotes = notes.map((n) => ({
    ...n,
    path: n.path.replace(/\\/g, "/").replace(/^\/+/, "")
  }));

  const byPath = new Map<string, VaultNoteInput>();
  const byBasenameLower = new Map<string, VaultNoteInput>();
  for (const note of normalizedNotes) {
    byPath.set(note.path.toLowerCase(), note);
    byPath.set(note.path.replace(/\.md$/i, "").toLowerCase(), note);
    if (!byBasenameLower.has(note.basename.toLowerCase())) {
      byBasenameLower.set(note.basename.toLowerCase(), note);
    }
  }

  const resolveNote = (target: string): VaultNoteInput | null => {
    const clean = target.replace(/\\/g, "/").replace(/^\/+|\.md$/gi, "").trim().toLowerCase();
    return byPath.get(clean) || byPath.get(`${clean}.md`) || byBasenameLower.get(clean) || null;
  };

  const startNote = resolveNote(entryPath);
  if (!startNote) {
    return {
      id: "note:missing",
      label: entryPath,
      rawText: entryPath,
      kind: "note",
      depth: 0,
      lineStart: 0,
      lineEnd: 0,
      wikilinks: [],
      children: []
    };
  }

  const buildRec = (note: VaultNoteInput, depth: number, ancestry: Set<string>): MindMapNode => {
    const parsed = parseMarkdownToMindMap(note.content, note.basename);
    const nextAncestry = new Set(ancestry);
    nextAncestry.add(note.path);

    const children: MindMapNode[] = [];
    for (const topHeading of parsed.root.children.slice(0, 6)) {
      if (topHeading.kind === "heading") {
        children.push({
          ...topHeading,
          id: `linked:${note.path}:${topHeading.id}`,
          depth: depth + 1,
          notePath: note.path,
          children: []
        });
      }
    }

    if (depth < maxDepth) {
      const links = extractNonFencedWikilinks(note.content);
      for (const linkTarget of links) {
        const linkedNote = resolveNote(linkTarget);
        if (linkedNote && !nextAncestry.has(linkedNote.path)) {
          children.push(buildRec(linkedNote, depth + 1, nextAncestry));
        }
      }
    }

    return {
      id: depth === 0 ? "root" : `linked-note:${depth}:${note.path}`,
      label: parsed.frontmatterTitle || note.basename,
      rawText: note.basename,
      kind: "note",
      depth,
      lineStart: 0,
      lineEnd: parsed.lines.length,
      wikilinks: [note.path.replace(/\.md$/i, "")],
      notePath: note.path,
      children
    };
  };

  return buildRec(startNote, 0, new Set<string>());
}
