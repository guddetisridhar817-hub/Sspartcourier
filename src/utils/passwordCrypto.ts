// Salted PBKDF2-SHA256 password hashing & verification using Web Crypto API
// Format: pbkdf2$<32-hex-salt>$<64-hex-derived-key>

const PBKDF2_ITERATIONS = 100000;

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function hexToBytes(hex: string): Uint8Array {
  const clean = hex.trim();
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i += 1) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

async function deriveKeyHex(password: string, salt: Uint8Array): Promise<string> {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    throw new Error('Web Crypto SubtleCrypto is unavailable in this environment.');
  }
  const encoder = new TextEncoder();
  const keyMaterial = await subtle.importKey(
    'raw',
    encoder.encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const saltBuffer = new Uint8Array(salt).buffer as ArrayBuffer;
  const bits = await subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: saltBuffer,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );
  return bytesToHex(new Uint8Array(bits));
}

export async function hashPartnerPassword(password: string): Promise<string> {
  const salt = new Uint8Array(16);
  globalThis.crypto.getRandomValues(salt);
  const saltHex = bytesToHex(salt);
  const derivedHex = await deriveKeyHex(password, salt);
  return `pbkdf2$${saltHex}$${derivedHex}`;
}

export async function verifyPartnerPassword(
  password: string,
  storedDigest: string
): Promise<boolean> {
  const parts = storedDigest.trim().split('$');
  if (parts.length !== 3 || parts[0] !== 'pbkdf2') {
    return false;
  }
  const [, saltHex, expectedHex] = parts;
  if (
    !/^[0-9a-f]{32}$/i.test(saltHex) ||
    !/^[0-9a-f]{64}$/i.test(expectedHex)
  ) {
    return false;
  }
  const salt = hexToBytes(saltHex);
  const computedHex = await deriveKeyHex(password, salt);
  if (computedHex.length !== expectedHex.length) {
    return false;
  }
  let diff = 0;
  for (let i = 0; i < computedHex.length; i += 1) {
    diff |= computedHex.charCodeAt(i) ^ expectedHex.toLowerCase().charCodeAt(i);
  }
  return diff === 0;
}
