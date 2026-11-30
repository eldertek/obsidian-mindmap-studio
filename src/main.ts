import { Plugin, TFile, WorkspaceLeaf } from "obsidian";
import { verifyOfflineLicense } from "./license";
import { MindMapStudioView, VIEW_TYPE_MINDMAP_STUDIO } from "./mindmap-view";
import { MindMapStudioSettingTab } from "./settings-tab";
import {
  DEFAULT_SETTINGS,
  type LicenseVerificationResult,
  type MindMapStudioSettings
} from "./types";

export default class MindMapStudioPlugin extends Plugin {
  settings: MindMapStudioSettings = { ...DEFAULT_SETTINGS };
  licenseResult: LicenseVerificationResult = {
    valid: false,
    status: "missing",
    message: "Free MIT mode active.",
    payload: null
  };

  async onload(): Promise<void> {
    await this.loadSettings();
    await this.refreshLicenseState();

    this.registerView(VIEW_TYPE_MINDMAP_STUDIO, (leaf) => new MindMapStudioView(leaf, this));

    this.addRibbonIcon("git-fork", "Open MindMap Studio", () => {
      void this.activateView("note");
    });

    this.addSettingTab(new MindMapStudioSettingTab(this.app, this));

    this.addCommand({
      id: "open-mindmap-studio",
      name: "Open interactive mind map for active note",
      callback: () => {
        void this.activateView("note");
      }
    });

    this.addCommand({
      id: "open-folder-mindmap-pro",
      name: "Open folder mind map (Pro)",
      callback: () => {
        void this.activateView("folder");
      }
    });

    this.addCommand({
      id: "export-mindmap-svg-pro",
      name: "Export mind map as SVG vector (Pro)",
      callback: () => {
        void this.triggerActiveViewExport("svg");
      }
    });

    this.addCommand({
      id: "export-mindmap-png-pro",
      name: "Export mind map as high-DPI PNG (Pro)",
      callback: () => {
        void this.triggerActiveViewExport("png");
      }
    });

    this.addCommand({
      id: "export-mindmap-mermaid-pro",
      name: "Export mind map as Mermaid diagram (Pro)",
      callback: () => {
        void this.triggerActiveViewExport("mermaid");
      }
    });

    this.addCommand({
      id: "export-mindmap-slides-pro",
      name: "Export mind map as HTML slide deck (Pro)",
      callback: () => {
        void this.triggerActiveViewExport("slides");
      }
    });

    this.registerEvent(
      this.app.workspace.on("active-leaf-change", () => {
        const activeFile = this.app.workspace.getActiveFile();
        if (activeFile && activeFile.extension === "md") {
          this.syncOpenViewsWithFile(activeFile);
        }
      })
    );

    this.registerEvent(
      this.app.vault.on("modify", (abstractFile) => {
        if (abstractFile instanceof TFile && abstractFile.extension === "md") {
          for (const leaf of this.app.workspace.getLeavesOfType(VIEW_TYPE_MINDMAP_STUDIO)) {
            const view = leaf.view;
            if (view instanceof MindMapStudioView && view.activeFile?.path === abstractFile.path) {
              void view.renderMindMap(false);
            }
          }
        }
      })
    );

    this.registerEvent(
      this.app.workspace.on("css-change", () => {
        this.refreshOpenViews();
      })
    );
  }

  onunload(): void {
    // Obsidian cleans up registered views and events automatically; never detach user leaves forcibly on unload.
  }

  async loadSettings(): Promise<void> {
    const saved = (await this.loadData()) as Partial<MindMapStudioSettings> | null;
    this.settings = { ...DEFAULT_SETTINGS, ...(saved || {}) };
  }

  async saveSettings(): Promise<void> {
    await this.saveData(this.settings);
  }

  async refreshLicenseState(): Promise<void> {
    this.licenseResult = await verifyOfflineLicense(this.settings.licenseKey);
  }

  refreshOpenViews(): void {
    for (const leaf of this.app.workspace.getLeavesOfType(VIEW_TYPE_MINDMAP_STUDIO)) {
      if (leaf.view instanceof MindMapStudioView) {
        void leaf.view.renderMindMap(false);
      }
    }
  }

  private syncOpenViewsWithFile(file: TFile): void {
    for (const leaf of this.app.workspace.getLeavesOfType(VIEW_TYPE_MINDMAP_STUDIO)) {
      if (leaf.view instanceof MindMapStudioView) {
        void leaf.view.setActiveMarkdownFile(file);
      }
    }
  }

  async activateView(initialMode: "note" | "folder" = "note"): Promise<void> {
    const { workspace } = this.app;
    let leaf: WorkspaceLeaf | null = null;
    const leaves = workspace.getLeavesOfType(VIEW_TYPE_MINDMAP_STUDIO);

    if (leaves.length > 0) {
      leaf = leaves[0];
    } else {
      leaf = workspace.getLeaf("split", this.settings.splitDirection);
      await leaf.setViewState({ type: VIEW_TYPE_MINDMAP_STUDIO, active: true });
    }

    workspace.revealLeaf(leaf);
    if (leaf.view instanceof MindMapStudioView) {
      if (initialMode === "folder" && this.licenseResult.valid) {
        leaf.view.mode = "folder";
      }
      await leaf.view.renderMindMap(true);
    }
  }

  private async triggerActiveViewExport(format: "svg" | "png" | "mermaid" | "slides"): Promise<void> {
    const leaves = this.app.workspace.getLeavesOfType(VIEW_TYPE_MINDMAP_STUDIO);
    if (leaves.length === 0) {
      await this.activateView("note");
    }
    const targetLeaf = this.app.workspace.getLeavesOfType(VIEW_TYPE_MINDMAP_STUDIO)[0];
    if (targetLeaf?.view instanceof MindMapStudioView) {
      await targetLeaf.view.runExport(format);
    }
  }
}
