/**
 * Verify Spitch-Signature against the exact HTTP request bytes with the endpoint's
 * signing secret. Use the body only after this resolves to true. The default
 * freshness window is five minutes in either direction.
 */
export async function verifyWebhookSignature(
  rawBody: Uint8Array,
  signatureHeader: string | null | undefined,
  secret: string,
  { toleranceSeconds = 300 }: { toleranceSeconds?: number } = {},
): Promise<boolean> {
  if (!Number.isSafeInteger(toleranceSeconds) || toleranceSeconds < 0) {
    throw new RangeError('toleranceSeconds must be a nonnegative safe integer.');
  }
  if (typeof signatureHeader !== 'string' || typeof secret !== 'string' || !secret) return false;
  if (!ArrayBuffer.isView(rawBody) || rawBody.BYTES_PER_ELEMENT !== 1) return false;
  let timestamp: string | undefined;
  const signatures: string[] = [];
  for (const field of signatureHeader.split(',')) {
    const part = field.trim();
    const separator = part.indexOf('=');
    if (separator <= 0 || separator === part.length - 1) return false;
    const key = part.slice(0, separator);
    const value = part.slice(separator + 1);
    if (key === 't') {
      if (timestamp !== undefined || !/^(?:0|[1-9][0-9]*)$/.test(value)) return false;
      timestamp = value;
    } else if (key === 'v1') {
      if (!/^[0-9a-f]{64}$/.test(value)) return false;
      signatures.push(value);
    }
  }
  if (timestamp === undefined || !signatures.length) return false;
  const seconds = Number(timestamp);
  if (
    !Number.isSafeInteger(seconds) ||
    Math.abs(Math.floor(Date.now() / 1000) - seconds) > toleranceSeconds
  ) {
    return false;
  }

  const utf8 = new TextEncoder();
  const prefix = utf8.encode(timestamp + '.');
  const message = new Uint8Array(prefix.length + rawBody.byteLength);
  message.set(prefix);
  message.set(rawBody, prefix.length);
  const key = await globalThis.crypto.subtle.importKey(
    'raw',
    utf8.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['verify'],
  );
  // During rotation the sender includes a v1 MAC for each active secret.
  for (const hex of signatures) {
    const mac = Uint8Array.from(hex.match(/../g)!, (pair) => parseInt(pair, 16));
    if (await globalThis.crypto.subtle.verify('HMAC', key, mac, message)) return true;
  }
  return false;
}
