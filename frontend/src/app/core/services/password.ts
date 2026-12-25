// Hanya untuk mode demo. Di produksi password di-hash oleh server, bukan di browser.
export const randomSalt = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('');

export async function hashPassword(password: string, salt: string) {
  const data = new TextEncoder().encode(salt + password);
  // crypto.subtle hanya ada di https atau localhost
  if (!crypto.subtle) return 'x' + data.reduce((h, b) => Math.imul(h ^ b, 16777619) >>> 0, 2166136261).toString(16);
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', data)), b => b.toString(16).padStart(2, '0')).join('');
}
