import { randomBytes, scrypt, timingSafeEqual, createHash } from 'node:crypto';

const N = 32768, R = 8, P = 1, LEN = 64, maxmem = 128 * 1024 * 1024;
const derive = (pw: string, salt: Buffer, n: number, r: number, p: number) =>
  new Promise<Buffer>((ok, bad) => scrypt(pw.normalize('NFKC'), salt, LEN, { N: n, r, p, maxmem }, (e, k) => (e ? bad(e) : ok(k))));

export async function hashPassword(pw: string) {
  const salt = randomBytes(16);
  return ['scrypt', N, R, P, salt.toString('base64'), (await derive(pw, salt, N, R, P)).toString('base64')].join('$');
}
export async function checkPassword(pw: string, stored: string) {
  const [, n, r, p, salt, key] = stored.split('$');
  const want = Buffer.from(key, 'base64');
  const got = await derive(pw, Buffer.from(salt, 'base64'), +n, +r, +p);
  return want.length === got.length && timingSafeEqual(want, got);
}
export const token = () => randomBytes(32).toString('base64url');
export const sha = (s: string) => createHash('sha256').update(s).digest('hex');

/** Código legible, sin caracteres que se confundan: 20 letras, unos 97 bits. */
export function recoveryCode() {
  const abc = 'ABCDEFGHJKMNPQRSTVWXYZ23456789';
  let out = '';
  while (out.length < 20) for (const b of randomBytes(32)) if (b < 240 && out.length < 20) out += abc[b % 30];
  return out.match(/.{5}/g)!.join('-');
}
export const cleanCode = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, '');
