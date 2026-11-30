import esbuild from "esbuild";
import process from "node:process";

const prod = process.argv[2] === "production";

const banner = `/*
MindMap Studio v0.1.0 for Obsidian
Core MIT License - Copyright (c) 2020 James Lynch, Copyright (c) 2026 Eclipse Technology
Pro modules unlocked via 100% offline Ed25519 key (OMM1.*) with zero network telemetry.
*/`;

const context = await esbuild.context({
  banner: { js: banner },
  entryPoints: ["src/main.ts"],
  bundle: true,
  external: [
    "obsidian",
    "electron",
    "@codemirror/autocomplete",
    "@codemirror/collab",
    "@codemirror/commands",
    "@codemirror/language",
    "@codemirror/lint",
    "@codemirror/search",
    "@codemirror/state",
    "@codemirror/view",
    "@lezer/common",
    "@lezer/highlight",
    "@lezer/lr"
  ],
  format: "cjs",
  target: "es2022",
  logLevel: "info",
  sourcemap: prod ? false : "inline",
  treeShaking: true,
  minify: prod,
  outfile: "main.js"
});

if (prod) {
  await context.rebuild();
  await context.dispose();
} else {
  await context.watch();
}
