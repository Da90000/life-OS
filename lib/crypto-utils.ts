/**
 * lib/crypto-utils.ts
 * AES-GCM encryption/decryption using the Web Crypto API.
 * Replaces the insecure btoa/atob "obfuscation" that was used before.
 *
 * NOTE: This uses a fixed key derivation — the security model here is
 * "not stored in plaintext", not truly user-keyed encryption.
 * For a single-user app, this is a significant improvement over Base64.
 */

const PBKDF2_SALT = "life-os-salt-v1";
const PBKDF2_INFO = "life-os-key-v1";
const ITERATIONS = 100_000;

async function getKey(): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    enc.encode(PBKDF2_INFO),
    "PBKDF2",
    false,
    ["deriveKey"]
  );
  return crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt: enc.encode(PBKDF2_SALT),
      iterations: ITERATIONS,
      hash: "SHA-256",
    },
    keyMaterial,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}

/**
 * Encrypts a plaintext string using AES-GCM.
 * Returns a Base64-encoded string containing the IV prepended to the ciphertext.
 */
export async function encryptValue(plaintext: string): Promise<string> {
  if (!plaintext) return "";
  try {
    const key = await getKey();
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const enc = new TextEncoder();
    const ciphertext = await crypto.subtle.encrypt(
      { name: "AES-GCM", iv },
      key,
      enc.encode(plaintext)
    );
    const combined = new Uint8Array(iv.byteLength + ciphertext.byteLength);
    combined.set(iv, 0);
    combined.set(new Uint8Array(ciphertext), iv.byteLength);
    return btoa(String.fromCharCode(...combined));
  } catch {
    return "";
  }
}

/**
 * Decrypts a Base64-encoded AES-GCM ciphertext string.
 * Returns the original plaintext, or empty string on failure.
 */
export async function decryptValue(encoded: string): Promise<string> {
  if (!encoded) return "";
  try {
    const key = await getKey();
    const combined = Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0));
    const iv = combined.slice(0, 12);
    const ciphertext = combined.slice(12);
    const plaintext = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv },
      key,
      ciphertext
    );
    return new TextDecoder().decode(plaintext);
  } catch {
    // Decryption failed — likely a legacy btoa-encoded key or corrupted data
    return "";
  }
}
