import { ItemView, Notice, TFile, WorkspaceLeaf } from "obsidian";
import {
  exportHtmlSlideDeck,
  exportMermaidMindmap,
  exportStandaloneSvg,
  rasterizeMindMapPngBytes
} from "./exporters";
import { hasProFeature } from "./license";
import type MindMapStudioPlugin from "./main";
import {
  addChildMindMapNode,
  deleteMindMapNode,
  parseMarkdownToMindMap,
  renameMindMapNode,
  reorderMindMapNode
} from "./markdown-ast";
import { computeMindMapLayout, renderMindMapSvgString } from "./svg-renderer";
import type { MindMapLayout, MindMapNode, VaultNoteInput } from "./types";
import { buildFolderMindMap, buildLinkedNotesMindMap } from "./vault-graph";

export const VIEW_TYPE_MINDMAP_STUDIO = "mindmap-studio-view";

type StudioMode = "note" | "folder" | "linked";

export class MindMapStudioView extends ItemView {
  plugin: MindMapStudioPlugin;
  activeFile: TFile | null = null;
  mode: StudioMode = "note";
  selectedNodeId: string | null = "root";
  collapsedIds = new Set<string>();
  zoom = 1;
  panX = 0;
  panY = 0;
  currentRoot: MindMapNode | null = null;
  currentLayout: MindMapLayout | null = null;

  private stageEl!: HTMLElement;
  private viewportEl!: HTMLElement;
  private editorBarEl!: HTMLElement;
  private editInputEl!: HTMLInputElement;
  private statusLabelEl!: HTMLElement;
  private isDragging = false;
  private dragStartX = 0;
  private dragStartY = 0;

  constructor(leaf: WorkspaceLeaf, plugin: MindMapStudioPlugin) {
    super(leaf);
    this.plugin = plugin;
  }

  getViewType(): string {
    return VIEW_TYPE_MINDMAP_STUDIO;
  }

  getDisplayText(): string {
    if (this.mode === "folder" && this.activeFile?.parent) {
      return `MindMap Folder - ${this.activeFile.parent.name || "Vault"}`;
    }
    if (this.mode === "linked" && this.activeFile) {
      return `MindMap Graph - ${this.activeFile.basename}`;
    }
    return this.activeFile ? `MindMap - ${this.activeFile.basename}` : "MindMap Studio";
  }

  getIcon(): string {
    return "git-fork";
  }

  async onOpen(): Promise<void> {
    const rootEl = this.contentEl;
    rootEl.empty();
    rootEl.addClass("omm-view-root");
    rootEl.tabIndex = 0;

    this.buildToolbar(rootEl);
    this.buildEditorBar(rootEl);

    this.stageEl = rootEl.createDiv({ cls: "omm-stage" });
    this.viewportEl = this.stageEl.createDiv({ cls: "omm-viewport" });

    this.registerStageInteractions(rootEl);

    const currentFile = this.app.workspace.getActiveFile();
    if (currentFile && currentFile.extension === "md") {
      this.activeFile = currentFile;
    }
    await this.renderMindMap(true);
  }

  async onClose(): Promise<void> {
    this.contentEl.empty();
  }

  private isDarkThemeActive(): boolean {
    if (!this.plugin.settings.syncWithTheme) {
      return true;
    }
    return typeof document !== "undefined" && document.body.classList.contains("theme-dark");
  }

  private buildToolbar(parent: HTMLElement): void {
    const bar = parent.createDiv({ cls: "omm-toolbar" });

    const modeGroup = bar.createDiv({ cls: "omm-segmented" });
    const modes: { id: StudioMode; label: string; proOnly: boolean }[] = [
      { id: "note", label: "Active note", proOnly: false },
      { id: "folder", label: "Folder map", proOnly: true },
      { id: "linked", label: "Linked graph", proOnly: true }
    ];
    for (const item of modes) {
      const btn = modeGroup.createEl("button", {
        text: item.label,
        cls: `omm-seg-btn${this.mode === item.id ? " is-active" : ""}`,
        attr: { type: "button", "data-mode": item.id }
      });
      btn.addEventListener("click", async () => {
        if (item.proOnly && !hasProFeature(this.plugin.licenseResult, "multinote")) {
          new Notice("Folder and Linked Vault Mind Maps require a MindMap Studio Pro key (Settings -> MindMap Studio).");
          return;
        }
        this.mode = item.id;
        this.selectedNodeId = "root";
        this.updateToolbarActiveStates();
        await this.renderMindMap(true);
      });
    }

    const navGroup = bar.createDiv({ cls: "omm-btn-group" });
    this.createActionButton(navGroup, "Zoom -", () => this.adjustZoom(-0.15));
    this.createActionButton(navGroup, "Fit", () => this.fitToStage());
    this.createActionButton(navGroup, "Zoom +", () => this.adjustZoom(0.15));

    const exportGroup = bar.createDiv({ cls: "omm-btn-group" });
    this.createActionButton(exportGroup, "SVG", () => void this.runExport("svg"));
    this.createActionButton(exportGroup, "PNG", () => void this.runExport("png"));
    this.createActionButton(exportGroup, "Mermaid", () => void this.runExport("mermaid"));
    this.createActionButton(exportGroup, "Slides", () => void this.runExport("slides"));

    this.statusLabelEl = bar.createSpan({ cls: "omm-toolbar-status", text: "" });
  }

  private buildEditorBar(parent: HTMLElement): void {
    this.editorBarEl = parent.createDiv({ cls: "omm-editor-bar" });

    this.editInputEl = this.editorBarEl.createEl("input", {
      cls: "omm-node-input",
      attr: {
        type: "text",
        placeholder: "Select a node to rename or add a child branch (Pro)..."
      }
    });

    this.createActionButton(this.editorBarEl, "Rename", () => void this.handleNodeEdit("rename"));
    this.createActionButton(this.editorBarEl, "+ Child", () => void this.handleNodeEdit("add-child"));
    this.createActionButton(this.editorBarEl, "Up", () => void this.handleNodeEdit("up"));
    this.createActionButton(this.editorBarEl, "Down", () => void this.handleNodeEdit("down"));
    this.createActionButton(this.editorBarEl, "Fold", () => this.toggleSelectedCollapse());
    this.createActionButton(this.editorBarEl, "Delete", () => void this.handleNodeEdit("delete"));
  }

  private createActionButton(parent: HTMLElement, text: string, onClick: () => void): HTMLButtonElement {
    const btn = parent.createEl("button", {
      text,
      cls: "omm-action-btn",
      attr: { type: "button" }
    });
    btn.addEventListener("click", onClick);
    return btn;
  }

  private updateToolbarActiveStates(): void {
    const btns = this.contentEl.querySelectorAll<HTMLButtonElement>(".omm-seg-btn[data-mode]");
    btns.forEach((b) => {
      b.classList.toggle("is-active", b.getAttribute("data-mode") === this.mode);
    });
  }

  private registerStageInteractions(rootEl: HTMLElement): void {
    this.stageEl.addEventListener(
      "wheel",
      (ev: WheelEvent) => {
        ev.preventDefault();
        const delta = ev.deltaY < 0 ? 0.1 : -0.1;
        this.adjustZoom(delta);
      },
      { passive: false }
    );

    this.stageEl.addEventListener("pointerdown", (ev: PointerEvent) => {
      const targetEl = ev.target as HTMLElement | SVGElement | null;
      const nodeGroup = targetEl?.closest?.(".omm-node") as SVGGElement | null;
      if (nodeGroup) {
        const clickedId = nodeGroup.getAttribute("data-node-id");
        const notePath = nodeGroup.getAttribute("data-note-path");
        const wikilink = nodeGroup.getAttribute("data-wikilink");
        if (clickedId) {
          this.selectNode(clickedId);
        }
        if (ev.detail === 2) {
          if (this.mode !== "note" && notePath) {
            void this.app.workspace.openLinkText(notePath, "", false);
          } else if (wikilink && ev.ctrlKey) {
            void this.app.workspace.openLinkText(wikilink, this.activeFile?.path || "", false);
          } else {
            this.toggleSelectedCollapse();
          }
        }
        return;
      }

      this.isDragging = true;
      this.dragStartX = ev.clientX - this.panX;
      this.dragStartY = ev.clientY - this.panY;
      this.stageEl.setPointerCapture(ev.pointerId);
    });

    this.stageEl.addEventListener("pointermove", (ev: PointerEvent) => {
      if (!this.isDragging) {
        return;
      }
      this.panX = ev.clientX - this.dragStartX;
      this.panY = ev.clientY - this.dragStartY;
      this.applyViewportTransform();
    });

    this.stageEl.addEventListener("pointerup", (ev: PointerEvent) => {
      if (this.isDragging) {
        this.isDragging = false;
        this.stageEl.releasePointerCapture(ev.pointerId);
      }
    });

    rootEl.addEventListener("keydown", (ev: KeyboardEvent) => {
      const tag = (ev.target as HTMLElement | null)?.tagName?.toLowerCase();
      if (tag === "input" || tag === "textarea" || (ev.target as HTMLElement | null)?.isContentEditable) {
        if (ev.key === "Enter" && ev.target === this.editInputEl) {
          ev.preventDefault();
          void this.handleNodeEdit("rename");
        }
        return;
      }

      if (ev.key === "+" || ev.key === "=") {
        ev.preventDefault();
        this.adjustZoom(0.15);
      } else if (ev.key === "-") {
        ev.preventDefault();
        this.adjustZoom(-0.15);
      } else if (ev.key === "0") {
        ev.preventDefault();
        this.fitToStage();
      } else if (ev.key === " ") {
        ev.preventDefault();
        this.toggleSelectedCollapse();
      } else if (ev.key === "ArrowDown" || ev.key === "j") {
        ev.preventDefault();
        this.moveSelectionLinear(1);
      } else if (ev.key === "ArrowUp" || ev.key === "k") {
        ev.preventDefault();
        this.moveSelectionLinear(-1);
      }
    });
  }

  private selectNode(nodeId: string): void {
    this.selectedNodeId = nodeId;
    const found = this.currentLayout?.nodes.find((n) => n.id === nodeId);
    if (found && this.editInputEl) {
      this.editInputEl.value = found.node.rawText || found.node.label;
    }
    void this.renderMindMap(false);
  }

  private moveSelectionLinear(step: 1 | -1): void {
    if (!this.currentLayout || this.currentLayout.nodes.length === 0) {
      return;
    }
    const ordered = [...this.currentLayout.nodes].sort((a, b) => a.y - b.y || a.x - b.x);
    const idx = ordered.findIndex((n) => n.id === this.selectedNodeId);
    const nextIdx = idx < 0 ? 0 : (idx + step + ordered.length) % ordered.length;
    this.selectNode(ordered[nextIdx].id);
  }

  private toggleSelectedCollapse(): void {
    if (!this.selectedNodeId || this.selectedNodeId === "root") {
      return;
    }
    if (this.collapsedIds.has(this.selectedNodeId)) {
      this.collapsedIds.delete(this.selectedNodeId);
    } else {
      this.collapsedIds.add(this.selectedNodeId);
    }
    void this.renderMindMap(false);
  }

  private adjustZoom(delta: number): void {
    this.zoom = Math.min(2.6, Math.max(0.25, Math.round((this.zoom + delta) * 100) / 100));
    this.applyViewportTransform();
  }

  private fitToStage(): void {
    if (!this.currentLayout || !this.stageEl) {
      this.zoom = 1;
      this.panX = 16;
      this.panY = 16;
      this.applyViewportTransform();
      return;
    }
    const rect = this.stageEl.getBoundingClientRect();
    if (rect.width > 40 && rect.height > 40) {
      const scaleX = (rect.width - 32) / this.currentLayout.totalWidth;
      const scaleY = (rect.height - 32) / this.currentLayout.totalHeight;
      this.zoom = Math.min(1.25, Math.max(0.3, Math.min(scaleX, scaleY)));
    } else {
      this.zoom = 1;
    }
    this.panX = 16;
    this.panY = 16;
    this.applyViewportTransform();
  }

  private applyViewportTransform(): void {
    if (this.viewportEl) {
      this.viewportEl.style.transform = `translate(${this.panX}px, ${this.panY}px) scale(${this.zoom})`;
    }
    if (this.statusLabelEl && this.currentLayout) {
      const modeTag = this.plugin.licenseResult.valid ? "Pro" : "MIT";
      this.statusLabelEl.setText(`${this.currentLayout.nodes.length} nodes · ${Math.round(this.zoom * 100)}% · ${modeTag}`);
    }
  }

  async setActiveMarkdownFile(file: TFile | null): Promise<void> {
    if (!file || file.extension !== "md") {
      return;
    }
    const changed = this.activeFile?.path !== file.path;
    this.activeFile = file;
    if (changed) {
      this.collapsedIds.clear();
      this.selectedNodeId = "root";
    }
    await this.renderMindMap(changed);
  }

  private async collectVaultNotesInScope(folderPrefix: string): Promise<VaultNoteInput[]> {
    const mdFiles = this.app.vault.getMarkdownFiles().filter((f) =>
      !folderPrefix ? true : f.path === folderPrefix || f.path.startsWith(`${folderPrefix}/`)
    );
    const limited = mdFiles.slice(0, 120);
    const notes: VaultNoteInput[] = [];
    for (const file of limited) {
      const content = await this.app.vault.cachedRead(file);
      notes.push({ path: file.path, basename: file.basename, content });
    }
    return notes;
  }

  async renderMindMap(resetViewport: boolean = false): Promise<void> {
    if (!this.viewportEl) {
      return;
    }

    if (!this.activeFile) {
      this.viewportEl.empty();
      this.viewportEl.createDiv({
        cls: "omm-empty-state",
        text: "Open any Markdown note in Obsidian to visualize its Mind Map in real time."
      });
      return;
    }

    let rootNode: MindMapNode;
    if (this.mode === "folder" && hasProFeature(this.plugin.licenseResult, "multinote")) {
      const folderPath = this.activeFile.parent?.path === "/" ? "" : this.activeFile.parent?.path || "";
      const notes = await this.collectVaultNotesInScope(folderPath);
      rootNode = buildFolderMindMap(folderPath, notes);
    } else if (this.mode === "linked" && hasProFeature(this.plugin.licenseResult, "multinote")) {
      const notes = await this.collectVaultNotesInScope("");
      rootNode = buildLinkedNotesMindMap(this.activeFile.path, notes, 2);
    } else {
      const rawMd = await this.app.vault.cachedRead(this.activeFile);
      const parsed = parseMarkdownToMindMap(rawMd, this.activeFile.basename);
      rootNode = parsed.root;
    }

    this.currentRoot = rootNode;
    const isDark = this.isDarkThemeActive();
    const layout = computeMindMapLayout(rootNode, {
      spacingHorizontal: this.plugin.settings.spacingHorizontal,
      spacingVertical: this.plugin.settings.spacingVertical,
      nodeMaxChars: this.plugin.settings.nodeMaxChars,
      collapsedIds: this.collapsedIds,
      palette: this.plugin.settings.palette,
      darkMode: isDark
    });
    this.currentLayout = layout;

    const svgMarkup = renderMindMapSvgString(layout, {
      palette: this.plugin.settings.palette,
      darkMode: isDark,
      selectedNodeId: this.selectedNodeId,
      includeBackground: true
    });

    this.viewportEl.empty();
    const parser = new DOMParser();
    const doc = parser.parseFromString(svgMarkup, "image/svg+xml");
    const svgEl = doc.documentElement;
    if (svgEl && svgEl.tagName.toLowerCase() === "svg") {
      this.viewportEl.appendChild(document.importNode(svgEl, true));
    }

    if (resetViewport) {
      this.fitToStage();
    } else {
      this.applyViewportTransform();
    }
  }

  private async handleNodeEdit(
    action: "rename" | "add-child" | "up" | "down" | "delete"
  ): Promise<void> {
    if (!hasProFeature(this.plugin.licenseResult, "editor")) {
      new Notice("Bi-directional visual node editing is a MindMap Studio Pro feature (Settings -> MindMap Studio).");
      return;
    }
    if (this.mode !== "note" || !this.activeFile) {
      new Notice("Switch to Active Note mode to edit Markdown structure directly.");
      return;
    }
    if (!this.selectedNodeId) {
      new Notice("Select a node on the Mind Map first.");
      return;
    }

    try {
      const currentMd = await this.app.vault.read(this.activeFile);
      const inputVal = (this.editInputEl?.value || "").trim();
      let updatedMd = currentMd;

      if (action === "rename") {
        if (!inputVal) {
          new Notice("Enter a non-empty label in the editor bar.");
          return;
        }
        updatedMd = renameMindMapNode(currentMd, this.selectedNodeId, inputVal, this.activeFile.basename);
      } else if (action === "add-child") {
        const childText = inputVal || "New branch";
        updatedMd = addChildMindMapNode(currentMd, this.selectedNodeId, childText, this.activeFile.basename);
      } else if (action === "up") {
        updatedMd = reorderMindMapNode(currentMd, this.selectedNodeId, "up", this.activeFile.basename);
      } else if (action === "down") {
        updatedMd = reorderMindMapNode(currentMd, this.selectedNodeId, "down", this.activeFile.basename);
      } else if (action === "delete") {
        updatedMd = deleteMindMapNode(currentMd, this.selectedNodeId, this.activeFile.basename);
        this.selectedNodeId = "root";
      }

      if (updatedMd !== currentMd) {
        await this.app.vault.modify(this.activeFile, updatedMd);
        await this.renderMindMap(false);
      }
    } catch (err) {
      new Notice(err instanceof Error ? err.message : "Unable to update Markdown node.");
    }
  }

  async runExport(format: "svg" | "png" | "mermaid" | "slides"): Promise<void> {
    if (!hasProFeature(this.plugin.licenseResult, "exports")) {
      new Notice("Watermark-free SVG, Retina PNG, Mermaid, and HTML Slides exports require MindMap Studio Pro.");
      return;
    }
    if (!this.currentRoot || !this.activeFile) {
      new Notice("Open a Markdown note before exporting.");
      return;
    }

    const folderPrefix =
      this.activeFile.parent && this.activeFile.parent.path !== "/" ? `${this.activeFile.parent.path}/` : "";
    const baseSlug = `${folderPrefix}${this.activeFile.basename}-mindmap`;
    const isDark = this.isDarkThemeActive();

    try {
      if (format === "svg") {
        const svg = exportStandaloneSvg(this.currentRoot, {
          palette: this.plugin.settings.palette,
          darkMode: isDark,
          spacingHorizontal: this.plugin.settings.spacingHorizontal,
          spacingVertical: this.plugin.settings.spacingVertical
        });
        const targetPath = `${baseSlug}.svg`;
        await this.writeOrOverwriteVaultText(targetPath, svg);
        new Notice(`Saved vector Mind Map to ${targetPath}`);
      } else if (format === "mermaid") {
        const mmd = exportMermaidMindmap(this.currentRoot);
        const targetPath = `${baseSlug}.mmd`;
        await this.writeOrOverwriteVaultText(targetPath, `\`\`\`mermaid\n${mmd}\`\`\`\n`);
        new Notice(`Saved Mermaid Mind Map to ${targetPath}`);
      } else if (format === "slides") {
        const html = exportHtmlSlideDeck(this.currentRoot, {
          palette: this.plugin.settings.palette,
          darkMode: isDark,
          spacingHorizontal: this.plugin.settings.spacingHorizontal,
          spacingVertical: this.plugin.settings.spacingVertical
        });
        const targetPath = `${baseSlug}.slides.html`;
        await this.writeOrOverwriteVaultText(targetPath, html);
        new Notice(`Saved HTML Slide Deck to ${targetPath}`);
      } else if (format === "png") {
        const pngBytes = await rasterizeMindMapPngBytes(this.currentRoot, {
          palette: this.plugin.settings.palette,
          darkMode: isDark,
          scale: this.plugin.settings.exportPngScale,
          spacingHorizontal: this.plugin.settings.spacingHorizontal,
          spacingVertical: this.plugin.settings.spacingVertical
        });
        const targetPath = `${baseSlug}.png`;
        await this.writeOrOverwriteVaultBinary(targetPath, pngBytes);
        new Notice(`Saved ${this.plugin.settings.exportPngScale}x PNG to ${targetPath}`);
      }
    } catch (err) {
      new Notice(err instanceof Error ? err.message : "Export failed.");
    }
  }

  private async writeOrOverwriteVaultText(path: string, content: string): Promise<void> {
    const existing = this.app.vault.getAbstractFileByPath(path);
    if (existing && existing instanceof TFile) {
      await this.app.vault.modify(existing, content);
    } else {
      await this.app.vault.create(path, content);
    }
  }

  private async writeOrOverwriteVaultBinary(path: string, data: Uint8Array): Promise<void> {
    const copy = new Uint8Array(data.byteLength);
    copy.set(data);
    const existing = this.app.vault.getAbstractFileByPath(path);
    if (existing && existing instanceof TFile) {
      await this.app.vault.modifyBinary(existing, copy.buffer);
    } else {
      await this.app.vault.createBinary(path, copy.buffer);
    }
  }
}
