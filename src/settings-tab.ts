import { App, Notice, PluginSettingTab, Setting } from "obsidian";
import { redactLicenseToken } from "./license";
import type MindMapStudioPlugin from "./main";
import { PALETTES } from "./svg-renderer";
import type { MindMapPaletteId, SplitDirectionSetting } from "./types";

export class MindMapStudioSettingTab extends PluginSettingTab {
  plugin: MindMapStudioPlugin;

  constructor(app: App, plugin: MindMapStudioPlugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display(): void {
    const { containerEl } = this;
    containerEl.empty();
    containerEl.addClass("omm-settings-root");

    // General layout and theme controls sit directly at the top per Obsidian UI guidelines
    const splitSetting = new Setting(containerEl)
      .setName("Preview split direction")
      .setDesc("Choose how the mind map pane splits relative to your active Markdown editor.");
    const splitGroup = splitSetting.controlEl.createDiv({ cls: "omm-segmented" });
    for (const dir of ["horizontal", "vertical"] as SplitDirectionSetting[]) {
      const btn = splitGroup.createEl("button", {
        text: dir === "horizontal" ? "Horizontal" : "Vertical",
        cls: `omm-seg-btn${this.plugin.settings.splitDirection === dir ? " is-active" : ""}`,
        attr: { type: "button", "aria-pressed": String(this.plugin.settings.splitDirection === dir) }
      });
      btn.addEventListener("click", async () => {
        this.plugin.settings.splitDirection = dir;
        await this.plugin.saveSettings();
        this.display();
      });
    }

    new Setting(containerEl)
      .setName("Sync dark and light theme")
      .setDesc("Automatically match the active color scheme of your vault.")
      .addToggle((toggle) =>
        toggle.setValue(this.plugin.settings.syncWithTheme).onChange(async (val) => {
          this.plugin.settings.syncWithTheme = val;
          await this.plugin.saveSettings();
          this.plugin.refreshOpenViews();
        })
      );

    const paletteSetting = new Setting(containerEl)
      .setName("Color palette")
      .setDesc("Select the editorial branch and root palette for rendering and exports.");
    const paletteGroup = paletteSetting.controlEl.createDiv({ cls: "omm-segmented omm-segmented-wrap" });
    for (const [id, meta] of Object.entries(PALETTES) as [MindMapPaletteId, (typeof PALETTES)[MindMapPaletteId]][]) {
      const btn = paletteGroup.createEl("button", {
        text: meta.label,
        cls: `omm-seg-btn${this.plugin.settings.palette === id ? " is-active" : ""}`,
        attr: { type: "button", "aria-pressed": String(this.plugin.settings.palette === id) }
      });
      btn.addEventListener("click", async () => {
        this.plugin.settings.palette = id;
        await this.plugin.saveSettings();
        this.plugin.refreshOpenViews();
        this.display();
      });
    }

    new Setting(containerEl).setName("Spacing and export").setHeading();

    new Setting(containerEl)
      .setName("Horizontal branch spacing")
      .setDesc(`Distance in pixels between parent and child columns (${this.plugin.settings.spacingHorizontal}px).`)
      .addSlider((slider) =>
        slider
          .setLimits(44, 140, 4)
          .setValue(this.plugin.settings.spacingHorizontal)
          .setDynamicTooltip()
          .onChange(async (val) => {
            this.plugin.settings.spacingHorizontal = val;
            await this.plugin.saveSettings();
            this.plugin.refreshOpenViews();
          })
      );

    new Setting(containerEl)
      .setName("Vertical sibling spacing")
      .setDesc(`Vertical gap in pixels between sibling nodes (${this.plugin.settings.spacingVertical}px).`)
      .addSlider((slider) =>
        slider
          .setLimits(8, 36, 2)
          .setValue(this.plugin.settings.spacingVertical)
          .setDynamicTooltip()
          .onChange(async (val) => {
            this.plugin.settings.spacingVertical = val;
            await this.plugin.saveSettings();
            this.plugin.refreshOpenViews();
          })
      );

    const scaleSetting = new Setting(containerEl)
      .setName("PNG export resolution (Pro)")
      .setDesc("Retina scale factor used when exporting high-definition PNG files.");
    const scaleGroup = scaleSetting.controlEl.createDiv({ cls: "omm-segmented" });
    for (const sc of [2, 3, 4] as const) {
      const btn = scaleGroup.createEl("button", {
        text: `${sc}x`,
        cls: `omm-seg-btn${this.plugin.settings.exportPngScale === sc ? " is-active" : ""}`,
        attr: { type: "button", "aria-pressed": String(this.plugin.settings.exportPngScale === sc) }
      });
      btn.addEventListener("click", async () => {
        this.plugin.settings.exportPngScale = sc;
        await this.plugin.saveSettings();
        this.display();
      });
    }

    new Setting(containerEl).setName("Optional Pro toolkit (offline Ed25519)").setHeading();
    this.renderLicenseCard(containerEl);
  }

  private renderLicenseCard(parent: HTMLElement): void {
    const card = parent.createDiv({ cls: "omm-license-card" });
    const header = card.createDiv({ cls: "omm-license-header" });
    header.createEl("strong", { text: "MindMap Studio Pro" });

    const ver = this.plugin.licenseResult;
    header.createSpan({
      text: ver.valid ? "Pro active" : "Free MIT mode",
      cls: `omm-status-pill ${ver.valid ? "is-pro" : "is-free"}`
    });

    card.createEl("p", {
      text: ver.valid
        ? `${ver.message} License ID ${ver.payload?.lid || "verified"} (${redactLicenseToken(this.plugin.settings.licenseKey)}).`
        : "Unlocks whole-folder and linked-note maps, bi-directional visual node editing, and watermark-free SVG, Retina PNG, Mermaid, and HTML slide exports (optional one-time key, verified 100% offline via WebCrypto Ed25519 with zero network calls).",
      cls: "omm-license-desc"
    });

    let draftKey = this.plugin.settings.licenseKey;
    new Setting(card)
      .setName("Offline license key (OMM1.*)")
      .setDesc("Manage or reissue your offline key on https://eclipse-technology.eu/espace-client/")
      .addText((text) => {
        text
          .setPlaceholder("OMM1.eyJ2Ijox...")
          .setValue(this.plugin.settings.licenseKey)
          .onChange((val) => {
            draftKey = val.trim();
          });
        text.inputEl.addClass("omm-key-input");
      })
      .addButton((btn) =>
        btn
          .setButtonText("Verify key")
          .setCta()
          .onClick(async () => {
            this.plugin.settings.licenseKey = draftKey;
            await this.plugin.saveSettings();
            await this.plugin.refreshLicenseState();
            new Notice(this.plugin.licenseResult.message);
            this.plugin.refreshOpenViews();
            this.display();
          })
      )
      .addButton((btn) =>
        btn.setButtonText("Clear").onClick(async () => {
          this.plugin.settings.licenseKey = "";
          await this.plugin.saveSettings();
          await this.plugin.refreshLicenseState();
          new Notice("License key cleared. Free MIT mode active.");
          this.plugin.refreshOpenViews();
          this.display();
        })
      );
  }
}
