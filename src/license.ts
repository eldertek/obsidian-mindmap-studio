import type { LicensePayload, LicenseVerificationResult } from "./types";

export const TOKEN_PREFIX = "OMM1";
export const SUPPORTED_VERSION = 1;

/**
 * Production Eclipse Technology Ed25519 public key (base64url, 32 raw bytes).
 * Shared across eclipse_license_factory.py and offline client verifiers.
 * Zero network calls, zero telemetry.
 */
export const DEFAULT_PUBLIC_KEY_B64U = "hm8mku9ZtG4dk0ZCyuC1utvKG5xmpjwSq09-JT0Cjbs";

export const DEFAULT_PRO_FEATURES = [
  "vault_folder_map",
  "bidirectional_sync",
  "hd_exports",
  "slides_deck"
] as const;

export type ProFeatureGroup = "multinote" | "editor" | "exports";

const FEATURE_EQUIVALENTS: Record<ProFeatureGroup, readonly string[]> = {
  multinote: ["multinote", "vault_folder_map"],
  editor: ["editor", "bidirectional_sync"],
  exports: ["exports", "hd_exports", "slides_deck"]
};

const ALLOWED_PRODUCT_SLUGS = new Set([
  "obsidian_mindmap_pro",
  "obsidian-mindmap-pro",
  "obsidian-mindmap-studio",
  "obsidian_mindmap_studio",
  "mindmap-studio",
  "mindmap_studio",
  "omm",
  "omm1"
]);

const BASE64URL_RE = /^[A-Za-z0-9_-]+$/;
const SHA256_HEX_RE = /^[0-9a-f]{64}$/;
const ISO_8601_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;

export function decodeBase64Url(encoded: string): Uint8Array | null {
  const clean = encoded.trim();
  if (!clean || !BASE64URL_RE.test(clean)) {
    return null;
  }
  const remainder = clean.length % 4;
  if (remainder === 1) {
    return null;
  }
  const padded =
    clean.replace(/-/g, "+").replace(/_/g, "/") +
    (remainder > 0 ? "=".repeat(4 - remainder) : "");

  try {
    const binary = atob(padded);
    const out = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      out[i] = binary.charCodeAt(i);
    }
    return out;
  } catch {
    return null;
  }
}

export function encodeBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

export function redactLicenseToken(token: string): string {
  const trimmed = (token || "").trim();
  if (!trimmed) {
    return "(none)";
  }
  const parts = trimmed.split(".");
  if (parts.length === 3 && parts[0]) {
    const tail = parts[2].slice(-6);
    return `${parts[0]}.[REDACTED].*${tail}`;
  }
  return "[REDACTED]";
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

function isValidIsoTimestamp(value: string): boolean {
  if (!ISO_8601_RE.test(value)) {
    return false;
  }
  const ms = Date.parse(value);
  return Number.isFinite(ms);
}

/**
 * Pure offline Ed25519 license verifier using standard WebCrypto SubtleCrypto.
 * Verifies OMM1.<payload_b64u>.<signature_b64u> with zero outbound network requests.
 */
export async function verifyOfflineLicense(
  token: string,
  publicKeyB64u: string = DEFAULT_PUBLIC_KEY_B64U,
  nowDate: Date = new Date()
): Promise<LicenseVerificationResult> {
  const trimmedToken = (token || "").trim();
  if (!trimmedToken) {
    return {
      valid: false,
      status: "missing",
      message: "No license key entered. Free MIT features remain active.",
      payload: null
    };
  }

  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    return {
      valid: false,
      status: "crypto_unavailable",
      message: "WebCrypto SubtleCrypto is required for offline Ed25519 verification.",
      payload: null
    };
  }

  const cleanPubKey = (publicKeyB64u || "").trim();
  if (!cleanPubKey) {
    return {
      valid: false,
      status: "unconfigured_key",
      message: "Ed25519 verification public key is not configured.",
      payload: null
    };
  }

  const publicKeyBytes = decodeBase64Url(cleanPubKey);
  if (!publicKeyBytes || publicKeyBytes.length !== 32) {
    return {
      valid: false,
      status: "unconfigured_key",
      message: "Configured Ed25519 public key must decode to 32 raw bytes.",
      payload: null
    };
  }

  const parts = trimmedToken.split(".");
  if (parts.length !== 3 || parts[0] !== TOKEN_PREFIX || !parts[1] || !parts[2]) {
    return {
      valid: false,
      status: "malformed",
      message: `License key must match ${TOKEN_PREFIX}.<payload>.<signature>.`,
      payload: null
    };
  }

  const [prefix, payloadB64u, signatureB64u] = parts;
  const payloadBytes = decodeBase64Url(payloadB64u);
  const signatureBytes = decodeBase64Url(signatureB64u);

  if (!payloadBytes || !signatureBytes) {
    return {
      valid: false,
      status: "malformed",
      message: "License key contains invalid base64url segments.",
      payload: null
    };
  }

  if (signatureBytes.length !== 64) {
    return {
      valid: false,
      status: "invalid_signature",
      message: "Ed25519 signature must be 64 bytes.",
      payload: null
    };
  }

  try {
    const cryptoKey = await subtle.importKey(
      "raw",
      toArrayBuffer(publicKeyBytes),
      { name: "Ed25519" },
      false,
      ["verify"]
    );
    const signingInput = new TextEncoder().encode(`${prefix}.${payloadB64u}`);
    const sigOk = await subtle.verify(
      { name: "Ed25519" },
      cryptoKey,
      toArrayBuffer(signatureBytes),
      toArrayBuffer(signingInput)
    );
    if (!sigOk) {
      return {
        valid: false,
        status: "invalid_signature",
        message: "Ed25519 cryptographic signature check failed.",
        payload: null
      };
    }
  } catch {
    return {
      valid: false,
      status: "invalid_signature",
      message: "Ed25519 verification failed in WebCrypto.",
      payload: null
    };
  }

  let decoded: unknown;
  try {
    const jsonText = new TextDecoder("utf-8", { fatal: true }).decode(payloadBytes);
    decoded = JSON.parse(jsonText);
  } catch {
    return {
      valid: false,
      status: "invalid_payload",
      message: "License payload is not valid UTF-8 JSON.",
      payload: null
    };
  }

  if (!decoded || typeof decoded !== "object" || Array.isArray(decoded)) {
    return {
      valid: false,
      status: "invalid_payload",
      message: "License payload must decode to a JSON object.",
      payload: null
    };
  }

  const obj = decoded as Record<string, unknown>;
  const version = obj.v ?? SUPPORTED_VERSION;
  if (typeof version !== "number" || !Number.isInteger(version) || version !== SUPPORTED_VERSION) {
    return {
      valid: false,
      status: "invalid_payload",
      message: "Unsupported license payload version.",
      payload: null
    };
  }

  if (typeof obj.plan !== "string" || !obj.plan.trim()) {
    return {
      valid: false,
      status: "invalid_payload",
      message: "License payload is missing a valid plan.",
      payload: null
    };
  }

  if (typeof obj.email_hash !== "string" || !SHA256_HEX_RE.test(obj.email_hash)) {
    return {
      valid: false,
      status: "invalid_payload",
      message: "License payload must include a lowercase SHA-256 email_hash.",
      payload: null
    };
  }

  if (typeof obj.issued_at !== "string" || !isValidIsoTimestamp(obj.issued_at.trim())) {
    return {
      valid: false,
      status: "invalid_payload",
      message: "License payload must include a valid ISO-8601 issued_at timestamp.",
      payload: null
    };
  }

  if (typeof obj.seats !== "number" || !Number.isInteger(obj.seats) || obj.seats < 1) {
    return {
      valid: false,
      status: "invalid_payload",
      message: "License payload seats must be an integer >= 1.",
      payload: null
    };
  }

  let lid = "";
  if ("lid" in obj && obj.lid !== undefined) {
    if (typeof obj.lid !== "string" || !obj.lid.trim()) {
      return {
        valid: false,
        status: "invalid_payload",
        message: "License id (lid) must be a non-empty string when present.",
        payload: null
      };
    }
    lid = obj.lid.trim();
  }

  const rawSlug =
    typeof obj.app === "string"
      ? obj.app.trim().toLowerCase()
      : typeof obj.app_slug === "string"
        ? obj.app_slug.trim().toLowerCase()
        : typeof obj.product === "string"
          ? obj.product.trim().toLowerCase()
          : "";
  if (rawSlug && !ALLOWED_PRODUCT_SLUGS.has(rawSlug)) {
    return {
      valid: false,
      status: "wrong_product",
      message: `License key belongs to another product (${rawSlug}).`,
      payload: null
    };
  }

  const expRaw =
    typeof obj.exp === "string"
      ? obj.exp.trim()
      : typeof obj.expires_at === "string"
        ? obj.expires_at.trim()
        : "";
  if (expRaw) {
    if (!isValidIsoTimestamp(expRaw)) {
      return {
        valid: false,
        status: "invalid_payload",
        message: "License expiration timestamp is malformed.",
        payload: null
      };
    }
    if (Date.parse(expRaw) <= nowDate.getTime()) {
      return {
        valid: false,
        status: "expired",
        message: `License expired on ${expRaw}.`,
        payload: null
      };
    }
  }

  let features: string[] = [...DEFAULT_PRO_FEATURES];
  if ("features" in obj && obj.features !== undefined) {
    if (!Array.isArray(obj.features) || obj.features.length === 0) {
      return {
        valid: false,
        status: "invalid_payload",
        message: "License features must be a non-empty list of strings.",
        payload: null
      };
    }
    const cleanFeatures: string[] = [];
    for (const item of obj.features) {
      if (typeof item !== "string" || !item.trim()) {
        return {
          valid: false,
          status: "invalid_payload",
          message: "Every license feature entry must be a non-empty string.",
          payload: null
        };
      }
      const trimmedItem = item.trim();
      if (!cleanFeatures.includes(trimmedItem)) {
        cleanFeatures.push(trimmedItem);
      }
    }
    features = cleanFeatures;
  }

  const payload: LicensePayload = {
    v: version,
    plan: obj.plan.trim(),
    email_hash: obj.email_hash,
    issued_at: obj.issued_at.trim(),
    seats: obj.seats,
    lid,
    features,
    ...(rawSlug ? { app_slug: rawSlug } : {}),
    ...(expRaw ? { exp: expRaw } : {})
  };

  return {
    valid: true,
    status: "valid",
    message: `Pro unlocked (${payload.plan}, ${payload.seats} seat${payload.seats > 1 ? "s" : ""}).`,
    payload
  };
}

export function hasProFeature(
  verification: LicenseVerificationResult | null | undefined,
  feature: ProFeatureGroup
): boolean {
  if (!verification || !verification.valid || !verification.payload) {
    return false;
  }
  const list = verification.payload.features;
  if (list.includes("all") || list.includes("*")) {
    return true;
  }
  const accepted = FEATURE_EQUIVALENTS[feature] ?? [feature];
  return accepted.some((f) => list.includes(f));
}
