import { createHmac, timingSafeEqual } from 'node:crypto';

// Simple shared-password protection. If APP_PASSWORD is unset, the site is open.
const PASSWORD = process.env.APP_PASSWORD || '';
const COOKIE = 'tp_auth';

const token = () => createHmac('sha256', PASSWORD).update('travel-app:v1').digest('hex');

const safeEq = (a, b) => {
  const x = Buffer.from(String(a)), y = Buffer.from(String(b));
  return x.length === y.length && timingSafeEqual(x, y);
};

export function isAuthed(req) {
  if (!PASSWORD) return true;
  const m = (req.headers.cookie || '').match(new RegExp(`(?:^|; )${COOKIE}=([^;]+)`));
  return !!m && safeEq(m[1], token());
}

export function checkPassword(pw) {
  return !PASSWORD || safeEq(pw || '', PASSWORD);
}

export function authCookie() {
  return `${COOKIE}=${token()}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=31536000`;
}

export const passwordEnabled = () => !!PASSWORD;
