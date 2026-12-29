import { Injectable, signal } from '@angular/core';
import { api } from './api';

const COOLDOWN = 60;
export type Purpose = 'signup' | 'reset' | 'change_email';

// Kode dibuat dan diperiksa oleh server.
@Injectable({ providedIn: 'root' })
export class Verification {
  /** detik sampai kode boleh dikirim ulang */
  wait = signal(0);
  private last = '';
  private timer?: ReturnType<typeof setInterval>;

  /** pesan kesalahan, atau string kosong kalau berhasil */
  async send(email: string, purpose: Purpose) {
    if (email === this.last && this.wait() > 0) return '';
    const { error } = await api('/auth/send-code', 'POST', { email, purpose });
    if (error) return error;
    this.last = email;
    this.wait.set(COOLDOWN);
    clearInterval(this.timer);
    this.timer = setInterval(() => { this.wait.update(s => s - 1); if (this.wait() <= 0) clearInterval(this.timer); }, 1000);
    return '';
  }
  reset() { clearInterval(this.timer); this.last = ''; this.wait.set(0); }
}
