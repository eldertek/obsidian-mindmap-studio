import { execFileSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  buildSvgDataUri,
  exportHtmlSlideDeck,
  exportMermaidMindmap,
  exportStandaloneSvg
} from "../src/exporters";
import {
  DEFAULT_PUBLIC_KEY_B64U,
  TOKEN_PREFIX,
  decodeBase64Url,
  encodeBase64Url,
  hasProFeature,
  redactLicenseToken,
  verifyOfflineLicense
} from "../src/license";
import {
  addChildMindMapNode,
  deleteMindMapNode,
  parseMarkdownToMindMap,
  renameMindMapNode,
  reorderMindMapNode
} from "../src/markdown-ast";
import { computeMindMapLayout, renderMindMapSvgString } from "../src/svg-renderer";
import { buildFolderMindMap, buildLinkedNotesMindMap } from "../src/vault-graph";

async function generateTestEd25519Pair(): Promise<{
  publicKeyB64u: string;
  signToken: (payload: Record<string, unknown>, prefix?: string) => Promise<string>;
}> {
  const { publicKey, privateKey } = await globalThis.crypto.subtle.generateKey(
    { name: "Ed25519" },
    true,
    ["sign", "verify"]
  );
  const rawPub = new Uint8Array(await globalThis.crypto.subtle.exportKey("raw", publicKey));
  const publicKeyB64u = encodeBase64Url(rawPub);

  const signToken = async (
    payload: Record<string, unknown>,
    prefix: string = TOKEN_PREFIX
  ): Promise<string> => {
    const sortedKeys = Object.keys(payload).sort();
    const canonical: Record<string, unknown> = {};
    for (const k of sortedKeys) {
      canonical[k] = payload[k];
    }
    const payloadBytes = new TextEncoder().encode(JSON.stringify(canonical));
    const payloadB64u = encodeBase64Url(payloadBytes);
    const signingInput = new TextEncoder().encode(`${prefix}.${payloadB64u}`);
    const sigBuf = await globalThis.crypto.subtle.sign({ name: "Ed25519" }, privateKey, signingInput);
    const sigB64u = encodeBase64Url(new Uint8Array(sigBuf));
    return `${prefix}.${payloadB64u}.${sigB64u}`;
  };

  return { publicKeyB64u, signToken };
}

const VALID_EMAIL_HASH = crypto.createHash("sha256").update("client@example.com").digest("hex");

describe("Offline Ed25519 License Verifier (OMM1.*)", () => {
  it("1. validates the embedded Eclipse production Ed25519 public key length (32 bytes)", () => {
    const decoded = decodeBase64Url(DEFAULT_PUBLIC_KEY_B64U);
    expect(decoded).not.toBeNull();
    expect(decoded!.length).toBe(32);
  });

  it("2. verifies a valid OMM1.* Ed25519 license key roundtrip and unlocks Pro features", async () => {
    const { publicKeyB64u, signToken } = await generateTestEd25519Pair();
    const token = await signToken({
      v: 1,
      lid: "omm_01JTEST999",
      plan: "pro_lifetime",
      email_hash: VALID_EMAIL_HASH,
      issued_at: "2026-11-29T18:00:00Z",
      seats: 2,
      app_slug: "obsidian_mindmap_pro",
      features: ["multinote", "editor", "exports"]
    });

    const res = await verifyOfflineLicense(token, publicKeyB64u);
    expect(res.valid).toBe(true);
    expect(res.status).toBe("valid");
    expect(res.payload?.lid).toBe("omm_01JTEST999");
    expect(res.payload?.seats).toBe(2);
    expect(hasProFeature(res, "multinote")).toBe(true);
    expect(hasProFeature(res, "editor")).toBe(true);
    expect(hasProFeature(res, "exports")).toBe(true);
  });

  it("3. returns missing status cleanly when key is empty (Free MIT mode)", async () => {
    const res = await verifyOfflineLicense("   ");
    expect(res.valid).toBe(false);
    expect(res.status).toBe("missing");
    expect(hasProFeature(res, "exports")).toBe(false);
  });

  it("4. rejects tokens issued with another product prefix (e.g. DFPRO1 or SFTP1)", async () => {
    const { publicKeyB64u, signToken } = await generateTestEd25519Pair();
    const wrongPrefixToken = await signToken(
      {
        v: 1,
        lid: "dfpro_123",
        plan: "pro_lifetime",
        email_hash: VALID_EMAIL_HASH,
        issued_at: "2026-11-29T18:00:00Z",
        seats: 1
      },
      "DFPRO1"
    );

    const res = await verifyOfflineLicense(wrongPrefixToken, publicKeyB64u);
    expect(res.valid).toBe(false);
    expect(res.status).toBe("malformed");
  });

  it("5. rejects tampered payload bytes with invalid_signature", async () => {
    const { publicKeyB64u, signToken } = await generateTestEd25519Pair();
    const token = await signToken({
      v: 1,
      lid: "omm_tamper",
      plan: "pro_lifetime",
      email_hash: VALID_EMAIL_HASH,
      issued_at: "2026-11-29T18:00:00Z",
      seats: 1
    });

    const parts = token.split(".");
    const forgedPayload = encodeBase64Url(
      new TextEncoder().encode(
        JSON.stringify({
          v: 1,
          lid: "omm_tamper",
          plan: "enterprise_999",
          email_hash: VALID_EMAIL_HASH,
          issued_at: "2026-11-29T18:00:00Z",
          seats: 99
        })
      )
    );
    const tampered = `${parts[0]}.${forgedPayload}.${parts[2]}`;
    const res = await verifyOfflineLicense(tampered, publicKeyB64u);
    expect(res.valid).toBe(false);
    expect(res.status).toBe("invalid_signature");
  });

  it("6. rejects foreign app_slug inside a signed OMM1 payload", async () => {
    const { publicKeyB64u, signToken } = await generateTestEd25519Pair();
    const token = await signToken({
      v: 1,
      lid: "omm_wrong_slug",
      plan: "pro_lifetime",
      email_hash: VALID_EMAIL_HASH,
      issued_at: "2026-11-29T18:00:00Z",
      seats: 1,
      app_slug: "nextbackup_pro"
    });

    const res = await verifyOfflineLicense(token, publicKeyB64u);
    expect(res.valid).toBe(false);
    expect(res.status).toBe("wrong_product");
  });

  it("7. rejects expired optional exp timestamp and invalid email_hash", async () => {
    const { publicKeyB64u, signToken } = await generateTestEd25519Pair();
    const expiredToken = await signToken({
      v: 1,
      lid: "omm_exp",
      plan: "pro_trial",
      email_hash: VALID_EMAIL_HASH,
      issued_at: "2026-10-01T00:00:00Z",
      exp: "2026-11-01T00:00:00Z",
      seats: 1
    });

    const resExp = await verifyOfflineLicense(
      expiredToken,
      publicKeyB64u,
      new Date("2026-11-29T18:00:00Z")
    );
    expect(resExp.valid).toBe(false);
    expect(resExp.status).toBe("expired");

    const badHashToken = await signToken({
      v: 1,
      lid: "omm_badhash",
      plan: "pro_lifetime",
      email_hash: "not-a-sha256",
      issued_at: "2026-11-29T18:00:00Z",
      seats: 1
    });
    const resHash = await verifyOfflineLicense(badHashToken, publicKeyB64u);
    expect(resHash.valid).toBe(false);
    expect(resHash.status).toBe("invalid_payload");
  });

  it("8. redacts license tokens safely without leaking raw signatures", () => {
    const fake = "OMM1.eyJ2IjoxfQ.abcdef1234567890SECRET987654";
    const redacted = redactLicenseToken(fake);
    expect(redacted).toBe("OMM1.[REDACTED].*987654");
    expect(redacted).not.toContain("SECRET");
  });

  it("8b. verifies real cross-language tokens minted by Python eclipse_license_factory.py", async () => {
    const factoryRoot = path.resolve(
      __dirname,
      "../../../Site eclipse-technology/demos-app/backend"
    );
    if (!fs.existsSync(factoryRoot)) {
      const { publicKeyB64u, signToken } = await generateTestEd25519Pair();
      const standaloneToken = await signToken({
        app: "obsidian_mindmap_pro",
        email_hash: VALID_EMAIL_HASH,
        features: ["vault_folder_map", "bidirectional_sync", "hd_exports", "slides_deck"],
        issued_at: "2026-11-30T00:00:00Z",
        lid: "omm_ci_standalone",
        plan: "pro_lifetime",
        seats: 3,
        v: 1
      });
      const res = await verifyOfflineLicense(standaloneToken, publicKeyB64u);
      expect(res.valid).toBe(true);
      expect(hasProFeature(res, "multinote")).toBe(true);
      expect(hasProFeature(res, "editor")).toBe(true);
      expect(hasProFeature(res, "exports")).toBe(true);
      return;
    }
    const pyCode = [
      "import sys, json, os, base64",
      `sys.path.insert(0, ${JSON.stringify(factoryRoot)})`,
      "from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey",
      "from cryptography.hazmat.primitives.serialization import Encoding, PublicFormat, PrivateFormat, NoEncryption",
      "from app.services.eclipse_license_factory import sign_product_license",
      "priv = Ed25519PrivateKey.generate()",
      "seed = base64.urlsafe_b64encode(priv.private_bytes(Encoding.Raw, PrivateFormat.Raw, NoEncryption())).decode().rstrip('=')",
      "pub = base64.urlsafe_b64encode(priv.public_key().public_bytes(Encoding.Raw, PublicFormat.Raw)).decode().rstrip('=')",
      "omm_tok, lid, _ = sign_product_license(seed, app_slug='obsidian_mindmap_pro', email='buyer@example.org', seats=3)",
      "nb_tok, _, _ = sign_product_license(seed, app_slug='nextbackup_pro', email='buyer@example.org', seats=1)",
      "print(json.dumps({'pub': pub, 'omm': omm_tok, 'lid': lid, 'nb': nb_tok}))"
    ].join("\n");

    const out = execFileSync("python", ["-X", "utf8", "-c", pyCode], { encoding: "utf8" }).trim();
    const data = JSON.parse(out) as { pub: string; omm: string; lid: string; nb: string };

    const validRes = await verifyOfflineLicense(data.omm, data.pub);
    expect(validRes.valid).toBe(true);
    expect(validRes.status).toBe("valid");
    expect(validRes.payload?.lid).toBe(data.lid);
    expect(validRes.payload?.seats).toBe(3);
    expect(hasProFeature(validRes, "multinote")).toBe(true);
    expect(hasProFeature(validRes, "editor")).toBe(true);
    expect(hasProFeature(validRes, "exports")).toBe(true);

    const crossProductRes = await verifyOfflineLicense(data.nb, data.pub);
    expect(crossProductRes.valid).toBe(false);
    expect(crossProductRes.status).toBe("malformed");
  });
});

describe("Lossless Markdown AST & Bi-directional Pro Editing", () => {
  const SAMPLE_MD = [
    "---",
    'title: "Product Strategy 2027"',
    "tags: [roadmap, q1]",
    "---",
    "",
    "## Discovery",
    "- Customer interviews with [[Acme Corp|Acme]]",
    "  - [x] Validate onboarding friction",
    "  - [ ] Review pricing tiers",
    "",
    "```python",
    "# This comment inside a code fence must NOT become a heading",
    "- nor should this line become a list node",
    "```",
    "",
    "## Delivery",
    "- Ship v0.1.0 bundle",
    "- Publish documentation"
  ].join("\n");

  it("9. parses YAML frontmatter, headings, nested tasks, and wikilinks while ignoring code fences", () => {
    const ast = parseMarkdownToMindMap(SAMPLE_MD, "Fallback");
    expect(ast.frontmatterTitle).toBe("Product Strategy 2027");
    expect(ast.root.label).toBe("Product Strategy 2027");
    expect(ast.root.children.map((c) => c.label)).toEqual(["Discovery", "Delivery"]);

    const discovery = ast.root.children[0];
    expect(discovery.children).toHaveLength(1);
    expect(discovery.children[0].label).toBe("Customer interviews with Acme");
    expect(discovery.children[0].wikilinks).toEqual(["Acme Corp"]);
    expect(discovery.children[0].children.map((c) => c.label)).toEqual([
      "[x] Validate onboarding friction",
      "[ ] Review pricing tiers"
    ]);
  });

  it("10. renames headings and task list items without corrupting YAML frontmatter or code blocks", () => {
    const ast = parseMarkdownToMindMap(SAMPLE_MD);
    const discoveryId = ast.root.children[0].id;
    const taskNodeId = ast.root.children[0].children[0].children[0].id;

    const afterHeadingRename = renameMindMapNode(SAMPLE_MD, discoveryId, "Market Discovery");
    expect(afterHeadingRename).toContain('title: "Product Strategy 2027"');
    expect(afterHeadingRename).toContain("tags: [roadmap, q1]");
    expect(afterHeadingRename).toContain("## Market Discovery");
    expect(afterHeadingRename).toContain("# This comment inside a code fence must NOT become a heading");

    const afterTaskRename = renameMindMapNode(afterHeadingRename, taskNodeId, "Validate SSO flow");
    expect(afterTaskRename).toContain("  - [x] Validate SSO flow");
  });

  it("11. adds child nodes under headings and nested list items cleanly", () => {
    const ast = parseMarkdownToMindMap(SAMPLE_MD);
    const delivery = ast.root.children[1];
    const firstBullet = delivery.children[0];

    const withNestedBullet = addChildMindMapNode(SAMPLE_MD, firstBullet.id, "Verify SHA256SUMS");
    const reparsed = parseMarkdownToMindMap(withNestedBullet);
    expect(reparsed.root.children[1].children[0].children[0].label).toBe("Verify SHA256SUMS");
    expect(withNestedBullet.startsWith("---\ntitle: \"Product Strategy 2027\"")).toBe(true);
  });

  it("12. reorders sibling branches (with their full subtrees) up and down", () => {
    const ast = parseMarkdownToMindMap(SAMPLE_MD);
    const deliveryId = ast.root.children[1].id;

    const swapped = reorderMindMapNode(SAMPLE_MD, deliveryId, "up");
    const reparsed = parseMarkdownToMindMap(swapped);
    expect(reparsed.root.children.map((c) => c.label)).toEqual(["Delivery", "Discovery"]);
    // Discovery's nested tasks and python code fence stayed intact with Discovery!
    expect(reparsed.root.children[1].children[0].children).toHaveLength(2);
    expect(swapped).toContain("```python");
  });

  it("13. deletes a branch cleanly while protecting the root node and frontmatter", () => {
    const ast = parseMarkdownToMindMap(SAMPLE_MD);
    expect(() => deleteMindMapNode(SAMPLE_MD, "root")).toThrow();

    const discoveryTask2 = ast.root.children[0].children[0].children[1].id;
    const afterDelete = deleteMindMapNode(SAMPLE_MD, discoveryTask2);
    expect(afterDelete).not.toContain("Review pricing tiers");
    expect(afterDelete).toContain("Validate onboarding friction");
    expect(afterDelete).toContain('title: "Product Strategy 2027"');
  });

  it("14. preserves CRLF line endings on Windows vault notes during edits", () => {
    const crlfMd = "---\r\ntitle: WinNote\r\n---\r\n\r\n## Alpha\r\n- Item 1\r\n";
    const ast = parseMarkdownToMindMap(crlfMd);
    const updated = renameMindMapNode(crlfMd, ast.root.children[0].id, "Alpha Updated");
    expect(updated).toContain("\r\n## Alpha Updated\r\n");
    expect(updated.split("\n").every((line, i, arr) => i === arr.length - 1 || line.endsWith("\r"))).toBe(true);
  });
});

describe("Pro Multi-Note Folder & Linked Knowledge Graph", () => {
  const VAULT_NOTES = [
    {
      path: "Projects/Atlas/Architecture.md",
      basename: "Architecture",
      content: "# Architecture\n## API Gateway\nSee [[Security]] and [[Billing]].\n## Storage\n"
    },
    {
      path: "Projects/Atlas/Security.md",
      basename: "Security",
      content: "---\ntitle: Zero-Trust Security\n---\n## Ed25519 Keys\nBacklink to [[Architecture]].\n"
    },
    {
      path: "Projects/Atlas/Sub/Billing.md",
      basename: "Billing",
      content: "# Billing\n## Stripe Webhooks\n"
    },
    {
      path: "Personal/Journal.md",
      basename: "Journal",
      content: "# Daily Notes\n"
    }
  ];

  it("15. builds a scoped hierarchical Folder Mind Map with subfolders, notes, and headings", () => {
    const folderRoot = buildFolderMindMap("Projects/Atlas", VAULT_NOTES);
    expect(folderRoot.label).toBe("Atlas (3 notes)");
    // Contains Architecture, Zero-Trust Security, and subfolder Sub -> Billing
    const childLabels = folderRoot.children.map((c) => c.label);
    expect(childLabels).toContain("Architecture");
    expect(childLabels).toContain("Zero-Trust Security");
    expect(childLabels).toContain("Sub");
    const subFolder = folderRoot.children.find((c) => c.label === "Sub")!;
    expect(subFolder.children[0].label).toBe("Billing");
    // Personal/Journal.md excluded cleanly
    expect(JSON.stringify(folderRoot)).not.toContain("Journal");
  });

  it("16. builds a Linked Notes graph following [[wikilinks]] without infinite cycles", () => {
    const graphRoot = buildLinkedNotesMindMap("Projects/Atlas/Architecture.md", VAULT_NOTES, 2);
    expect(graphRoot.label).toBe("Architecture");
    const linkedLabels = graphRoot.children.map((c) => c.label);
    expect(linkedLabels).toContain("Zero-Trust Security");
    expect(linkedLabels).toContain("Billing");
  });
});

describe("SVG Layout, Folding, XSS Escaping & Pro Exports", () => {
  const XSS_MD = [
    '# Executive <script>alert("xss")</script> Plan',
    "## Revenue & Growth",
    "- Launch MindMap Studio",
    "- Reach 500 EUR target",
    "## Engineering",
    "- Zero telemetry WebCrypto"
  ].join("\n");

  it("17. computes collision-free layout coordinates and respects collapsed node sets", () => {
    const ast = parseMarkdownToMindMap(XSS_MD);
    const fullLayout = computeMindMapLayout(ast.root);
    expect(fullLayout.nodes.length).toBe(6);
    expect(fullLayout.links.length).toBe(5);

    // Top-level siblings do not overlap vertically
    const [revNode, engNode] = fullLayout.root.children;
    expect(revNode.y + revNode.height).toBeLessThan(engNode.y);

    // Collapsing Revenue hides its 2 children and records +2 badge
    const collapsedLayout = computeMindMapLayout(ast.root, {
      collapsedIds: new Set([revNode.id])
    });
    expect(collapsedLayout.nodes.length).toBe(4);
    const collapsedRev = collapsedLayout.nodes.find((n) => n.id === revNode.id)!;
    expect(collapsedRev.hiddenDescendantCount).toBe(2);

    const svgCollapsed = renderMindMapSvgString(collapsedLayout);
    expect(svgCollapsed).toContain("+2");
  });

  it("18. strictly escapes XML/HTML characters in standalone SVG export (zero XSS)", () => {
    const ast = parseMarkdownToMindMap(XSS_MD);
    const svg = exportStandaloneSvg(ast.root, { palette: "obsidian-emerald", darkMode: false });
    expect(svg.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
    expect(svg).not.toContain("<script>alert");
    expect(svg).toContain("&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;");
    const dataUri = buildSvgDataUri(svg);
    expect(dataUri.startsWith("data:image/svg+xml;base64,")).toBe(true);
  });

  it("19. exports valid Mermaid mindmap syntax", () => {
    const ast = parseMarkdownToMindMap(XSS_MD);
    const mmd = exportMermaidMindmap(ast.root);
    expect(mmd.startsWith("mindmap\n")).toBe(true);
    expect(mmd).toContain('  root(("Executive <script>alert\'xss\'</script> Plan"))');
    expect(mmd).toContain('    "Revenue & Growth"');
    expect(mmd).toContain('      "Launch MindMap Studio"');
  });

  it("20. exports v3.5-compliant HTML Slide Deck (zero <select>, zero border-left >= 2px, XSS escaped)", () => {
    const ast = parseMarkdownToMindMap(XSS_MD);
    const slidesHtml = exportHtmlSlideDeck(ast.root, { palette: "eclipse-indigo", darkMode: true });
    expect(slidesHtml).toContain("<!DOCTYPE html>");
    expect(slidesHtml).toContain('data-slide-index="0"');
    expect(slidesHtml).toContain('data-slide-index="1"');
    expect(slidesHtml).toContain('data-slide-index="2"');
    expect(slidesHtml).not.toContain('<script>alert("xss")</script>');
    expect(slidesHtml.toLowerCase()).not.toContain("<select");
    expect(slidesHtml.toLowerCase()).not.toContain("border-left:");
    expect(slidesHtml).not.toContain("\u2013");
    expect(slidesHtml).not.toContain("\u2014");
  });
});

describe("Obsidian Manifest & Codebase Hygiene Gate", () => {
  const ROOT = path.resolve(__dirname, "..");

  it("21. enforces Obsidian manifest.json rules (valid semver, id without 'obsidian' or '-plugin', <250 char description)", () => {
    const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, "manifest.json"), "utf8"));
    const versions = JSON.parse(fs.readFileSync(path.join(ROOT, "versions.json"), "utf8"));
    expect(manifest.id).toBe("eclipse-mindmap-studio");
    expect(manifest.id).not.toContain("obsidian");
    expect(manifest.id.endsWith("plugin")).toBe(false);
    expect(manifest.name).toBe("MindMap Studio");
    expect(manifest.name.toLowerCase()).not.toContain("obsidian");
    expect(manifest.version).toBe("0.1.0");
    expect(versions[manifest.version]).toBe(manifest.minAppVersion);
    expect(manifest.description.length).toBeGreaterThan(20);
    expect(manifest.description.length).toBeLessThan(250);
    expect(manifest.description.endsWith(".")).toBe(true);
    expect(manifest.description.toLowerCase()).not.toContain("obsidian");
    expect(manifest.isDesktopOnly).toBe(false);
  });

  it("22. enforces zero U+2013/U+2014, zero native <select>, and zero border-left >= 2px across all project files", () => {
    const filesToCheck = [
      "manifest.json",
      "versions.json",
      "package.json",
      "styles.css",
      "README.md",
      "CHANGELOG.md",
      "STORE_SUBMISSION.md",
      "docs/BENCHMARK_ET_CHARTE_GRAPHIQUE.md",
      "LICENSE",
      "NOTICE",
      ...fs.readdirSync(path.join(ROOT, "src")).map((f) => `src/${f}`)
    ];

    for (const rel of filesToCheck) {
      const content = fs.readFileSync(path.join(ROOT, rel), "utf8");
      expect(content.includes("\u2013"), `U+2013 found in ${rel}`).toBe(false);
      expect(content.includes("\u2014"), `U+2014 found in ${rel}`).toBe(false);
      if (rel.endsWith(".css") || rel.endsWith(".ts")) {
        expect(/<select\b/i.test(content), `<select> found in ${rel}`).toBe(false);
        expect(/border-left\s*:\s*[2-9]\d*px/i.test(content), `border-left >= 2px in ${rel}`).toBe(false);
        expect(/#0a0e1a|#4f6df5/i.test(content), `cloned vitrine color in ${rel}`).toBe(false);
      }
    }
  });

  it("23. enforces Cypress Atlas default brand identity, brand assets, and Obsidian review rules (setHeading, zero innerHTML, zero Node Buffer)", () => {
    const ast = parseMarkdownToMindMap("# Atlas\n## Branch One\n- Leaf");
    const layout = computeMindMapLayout(ast.root, { darkMode: false });
    expect(layout.root.color).toBe("#0F5247");
    expect(layout.root.children[0].color).toBe("#C25127");

    const settingsSrc = fs.readFileSync(path.join(ROOT, "src/settings-tab.ts"), "utf8");
    expect(settingsSrc).toContain(".setHeading()");
    expect(/createEl\(\s*["']h[1-6]["']/i.test(settingsSrc)).toBe(false);

    for (const srcFile of fs.readdirSync(path.join(ROOT, "src"))) {
      const code = fs.readFileSync(path.join(ROOT, "src", srcFile), "utf8");
      expect(/\binnerHTML\b|\bouterHTML\b/.test(code), `innerHTML in ${srcFile}`).toBe(false);
      expect(/\bBuffer\b/.test(code), `Node Buffer in ${srcFile}`).toBe(false);
      expect(/from\s+["']node:/.test(code), `node: import in ${srcFile}`).toBe(false);
    }

    for (const assetRel of [
      "assets/brand/icon-1200x1200.png",
      "assets/brand/logo-lockup.png",
      "assets/brand/og-image.png",
      "docs/BENCHMARK_ET_CHARTE_GRAPHIQUE.md",
      "STORE_SUBMISSION.md"
    ]) {
      expect(fs.existsSync(path.join(ROOT, assetRel)), `missing ${assetRel}`).toBe(true);
    }
  });
});
