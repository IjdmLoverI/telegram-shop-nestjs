import { createHmac, timingSafeEqual } from 'node:crypto';

/** `subject.expiry.signature`, used for customer sessions and the owner's cookie. */
export function signToken(subject: string, ttlSeconds: number, secret: string): string {
  const body = `${subject}.${Math.floor(Date.now() / 1000) + ttlSeconds}`;
  return `${body}.${signature(body, secret)}`;
}

/** The subject, or null when the token is forged or too old. */
export function readToken(token: string, secret: string): string | null {
  const [subject, expiry, given] = token.split('.');
  if (!subject || !expiry || !given) return null;
  if (!safeEqual(given, signature(`${subject}.${expiry}`, secret))) return null;
  return Number(expiry) > Date.now() / 1000 ? subject : null;
}

export function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

function signature(body: string, secret: string): string {
  return createHmac('sha256', secret).update(body).digest('base64url');
}
