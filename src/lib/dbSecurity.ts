/**
 * Local Database Security & Cryptographic Integrity Utilities
 * Uses native Web Crypto API (SHA-256 integrity seals + PBKDF2 / AES-256-GCM encrypted backup vaults).
 */

export interface EncryptedVaultEnvelope {
  format: 'strong-local-vault-v1';
  algorithm: 'AES-GCM-256';
  kdf: 'PBKDF2-SHA256';
  iterations: number;
  salt: string; // base64
  iv: string; // base64
  ciphertext: string; // base64
  checksum: string; // SHA-256 of plaintext payload
  createdAt: string;
}

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function fromBase64(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * Computes a deterministic SHA-256 hex digest for any serializable data structure.
 * Used to detect storage corruption or unauthorized tampering of local workout records.
 */
export async function computeSHA256(data: unknown): Promise<string> {
  const json = typeof data === 'string' ? data : JSON.stringify(data);
  if (typeof window === 'undefined' || !window.crypto?.subtle) {
    // Fallback deterministic FNV-1a hex if SubtleCrypto is unavailable in insecure context
    let hash = 2166136261;
    for (let i = 0; i < json.length; i++) {
      hash ^= json.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    return `fallback-${(hash >>> 0).toString(16).padStart(8, '0')}`;
  }

  const encoded = new TextEncoder().encode(json);
  const digest = await window.crypto.subtle.digest('SHA-256', encoded);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function deriveKey(password: string, salt: Uint8Array, iterations: number): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const baseKey = await window.crypto.subtle.importKey(
    'raw',
    enc.encode(password),
    'PBKDF2',
    false,
    ['deriveKey']
  );

  return window.crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt as unknown as BufferSource,
      iterations,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

/**
 * Encrypts a database snapshot into a password-protected AES-256-GCM vault envelope.
 */
export async function encryptVault(payload: unknown, password: string): Promise<EncryptedVaultEnvelope> {
  if (!password || password.length < 4) {
    throw new Error('Passphrase must be at least 4 characters.');
  }
  if (typeof window === 'undefined' || !window.crypto?.subtle) {
    throw new Error('Web Crypto API requires HTTPS or localhost.');
  }

  const plaintext = JSON.stringify(payload);
  const checksum = await computeSHA256(plaintext);
  const iterations = 100_000;
  const salt = window.crypto.getRandomValues(new Uint8Array(16));
  const iv = window.crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(password, salt, iterations);

  const encryptedBuffer = await window.crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: iv as unknown as BufferSource },
    key,
    new TextEncoder().encode(plaintext)
  );

  return {
    format: 'strong-local-vault-v1',
    algorithm: 'AES-GCM-256',
    kdf: 'PBKDF2-SHA256',
    iterations,
    salt: toBase64(salt),
    iv: toBase64(iv),
    ciphertext: toBase64(new Uint8Array(encryptedBuffer)),
    checksum,
    createdAt: new Date().toISOString(),
  };
}

/**
 * Decrypts and integrity-verifies a password-protected AES-256-GCM vault envelope.
 */
export async function decryptVault<T = unknown>(
  envelope: EncryptedVaultEnvelope,
  password: string
): Promise<T> {
  if (envelope?.format !== 'strong-local-vault-v1') {
    throw new Error('Unsupported or corrupted vault file format.');
  }
  if (typeof window === 'undefined' || !window.crypto?.subtle) {
    throw new Error('Web Crypto API requires HTTPS or localhost.');
  }

  const salt = fromBase64(envelope.salt);
  const iv = fromBase64(envelope.iv);
  const ciphertext = fromBase64(envelope.ciphertext);
  const key = await deriveKey(password, salt, envelope.iterations || 100_000);

  let decryptedBuffer: ArrayBuffer;
  try {
    decryptedBuffer = await window.crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: iv as unknown as BufferSource },
      key,
      ciphertext as unknown as BufferSource
    );
  } catch {
    throw new Error('Incorrect passphrase or tampered vault file.');
  }

  const plaintext = new TextDecoder().decode(decryptedBuffer);
  const actualChecksum = await computeSHA256(plaintext);
  if (envelope.checksum && actualChecksum !== envelope.checksum) {
    throw new Error('Vault SHA-256 integrity verification failed.');
  }

  return JSON.parse(plaintext) as T;
}
