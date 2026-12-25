import { Injectable, signal } from '@angular/core';

const LIFETIME = 10 * 60_000;
const COOLDOWN = 60;

// SIMULASI: tidak ada email yang dikirim, kode ditampilkan di layar.
// Saat backend siap, ganti isi send() dan check() dengan panggilan API.
@Injectable({ providedIn: 'root' })
export class Verification {
  demoCode = signal('');
  /** detik sampai kode boleh dikirim ulang */
  wait = signal(0);
  private email = '';
  private expires = 0;
  private tries = 0;
  private timer?: ReturnType<typeof setInterval>;

  send(email: string) {
    // email yang sama dan masih dalam jeda: pakai kode yang sudah ada
    if (email === this.email && this.wait() > 0) return;
    const n = crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000;
    this.demoCode.set(String(n).padStart(6, '0'));
    this.email = email;
    this.expires = Date.now() + LIFETIME;
    this.tries = 0;
    this.wait.set(COOLDOWN);
    clearInterval(this.timer);
    this.timer = setInterval(() => { this.wait.update(s => s - 1); if (this.wait() <= 0) clearInterval(this.timer); }, 1000);
  }
  /** pesan kesalahan, atau string kosong kalau kodenya benar */
  check(email: string, code: string) {
    if (email !== this.email || !this.demoCode() || Date.now() > this.expires) return 'This code has expired. Send a new one.';
    if (this.tries >= 5) return 'Too many attempts. Send a new code.';
    if (code !== this.demoCode()) { this.tries++; return 'That code is not correct. Check it and try again.'; }
    return '';
  }
  reset() { clearInterval(this.timer); this.email = ''; this.demoCode.set(''); this.wait.set(0); }
}
