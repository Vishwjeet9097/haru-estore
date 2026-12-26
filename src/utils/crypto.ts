import { resolveBackendUrl } from './apiBase';

let cachedPublicKey: CryptoKey | null = null;

function pemToArrayBuffer(pem: string): ArrayBuffer {
  const clean = pem
    .replace(/-----BEGIN PUBLIC KEY-----/g, '')
    .replace(/-----END PUBLIC KEY-----/g, '')
    .replace(/\s+/g, '');
  const binary = window.atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

function base64ToArrayBuffer(b64: string): ArrayBuffer {
  const binary = window.atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

function arrayBufferToBase64(buf: ArrayBuffer | Uint8Array): string {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return window.btoa(binary);
}

async function getServerPublicKey(): Promise<CryptoKey> {
  if (cachedPublicKey) return cachedPublicKey;

  const res = await fetch(resolveBackendUrl('/api/v1/auth/public-key'), {
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) {
    throw new Error('Could not fetch server encryption key.');
  }
  const { publicKey } = (await res.json()) as { publicKey: string };
  cachedPublicKey = await window.crypto.subtle.importKey(
    'spki',
    pemToArrayBuffer(publicKey),
    { name: 'RSA-OAEP', hash: 'SHA-1' },
    false,
    ['encrypt']
  );
  return cachedPublicKey;
}

export interface EphemeralSession {
  aesKey: CryptoKey;
  encryptedKeyB64: string;
}

export interface EncryptedPayloadEnvelope {
  encryptedPayload: {
    encryptedKey: string;
    iv: string;
    ciphertext: string;
  };
}

export async function createEphemeralSession(): Promise<EphemeralSession> {
  if (typeof window === 'undefined' || !window.crypto?.subtle) {
    throw new Error('Web Crypto API is required for encrypted communication.');
  }

  const rsaKey = await getServerPublicKey();
  const aesKeyRaw = window.crypto.getRandomValues(new Uint8Array(32)); // 256-bit key

  const aesKey = await window.crypto.subtle.importKey(
    'raw',
    aesKeyRaw,
    { name: 'AES-GCM' },
    false,
    ['encrypt', 'decrypt']
  );

  const encryptedKey = await window.crypto.subtle.encrypt(
    { name: 'RSA-OAEP' },
    rsaKey,
    aesKeyRaw
  );

  return {
    aesKey,
    encryptedKeyB64: arrayBufferToBase64(encryptedKey),
  };
}

export async function encryptWithSession(
  session: EphemeralSession,
  rawJson: string
): Promise<EncryptedPayloadEnvelope> {
  const iv = window.crypto.getRandomValues(new Uint8Array(12));
  const plaintext = new TextEncoder().encode(rawJson);
  const ciphertext = await window.crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    session.aesKey,
    plaintext
  );

  return {
    encryptedPayload: {
      encryptedKey: session.encryptedKeyB64,
      iv: arrayBufferToBase64(iv),
      ciphertext: arrayBufferToBase64(ciphertext),
    },
  };
}

export async function decryptWithSession(
  session: EphemeralSession,
  encryptedResponse: { iv: string; ciphertext: string }
): Promise<unknown> {
  const iv = base64ToArrayBuffer(encryptedResponse.iv);
  const ciphertext = base64ToArrayBuffer(encryptedResponse.ciphertext);
  const decrypted = await window.crypto.subtle.decrypt(
    { name: 'AES-GCM', iv },
    session.aesKey,
    ciphertext
  );
  const text = new TextDecoder().decode(decrypted);
  return JSON.parse(text);
}
