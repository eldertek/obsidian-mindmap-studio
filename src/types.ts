export type SplitDirectionSetting = "horizontal" | "vertical";

export type MindMapPaletteId =
  | "cypress-atlas"
  | "obsidian-emerald"
  | "nordic-slate"
  | "amber-sand"
  | "monochrome-print"
  | "eclipse-indigo";

export type NodeSourceKind = "root" | "heading" | "list" | "folder" | "note";

export interface MindMapNode {
  id: string;
  label: string;
  rawText: string;
  kind: NodeSourceKind;
  depth: number;
  headingLevel?: number;
  listIndent?: number;
  listMarker?: string;
  taskCheckbox?: "[ ]" | "[x]" | "[X]" | null;
  lineStart: number;
  lineEnd: number;
  wikilinks: string[];
  notePath?: string;
  children: MindMapNode[];
}

export interface ParsedDocumentAst {
  frontmatter: string;
  frontmatterLineCount: number;
  frontmatterTitle: string | null;
  lineEnding: "\n" | "\r\n";
  lines: string[];
  root: MindMapNode;
  nodeMap: Map<string, MindMapNode>;
}

export interface LayoutNode {
  id: string;
  node: MindMapNode;
  x: number;
  y: number;
  width: number;
  height: number;
  color: string;
  collapsed: boolean;
  hiddenDescendantCount: number;
  parentId: string | null;
  children: LayoutNode[];
}

export interface LayoutLink {
  fromId: string;
  toId: string;
  pathD: string;
  color: string;
}

export interface MindMapLayout {
  root: LayoutNode;
  nodes: LayoutNode[];
  links: LayoutLink[];
  totalWidth: number;
  totalHeight: number;
}

export interface MindMapStudioSettings {
  splitDirection: SplitDirectionSetting;
  spacingHorizontal: number;
  spacingVertical: number;
  nodeMaxChars: number;
  palette: MindMapPaletteId;
  syncWithTheme: boolean;
  exportPngScale: 2 | 3 | 4;
  licenseKey: string;
}

export const DEFAULT_SETTINGS: MindMapStudioSettings = {
  splitDirection: "horizontal",
  spacingHorizontal: 76,
  spacingVertical: 14,
  nodeMaxChars: 54,
  palette: "cypress-atlas",
  syncWithTheme: true,
  exportPngScale: 3,
  licenseKey: ""
};

export interface LicensePayload {
  v: number;
  plan: string;
  email_hash: string;
  issued_at: string;
  seats: number;
  lid: string;
  features: string[];
  app_slug?: string;
  exp?: string;
}

export type LicenseStatus =
  | "valid"
  | "missing"
  | "malformed"
  | "invalid_signature"
  | "invalid_payload"
  | "expired"
  | "wrong_product"
  | "unconfigured_key"
  | "crypto_unavailable";

export interface LicenseVerificationResult {
  valid: boolean;
  status: LicenseStatus;
  message: string;
  payload: LicensePayload | null;
}

export interface VaultNoteInput {
  path: string;
  basename: string;
  content: string;
}
