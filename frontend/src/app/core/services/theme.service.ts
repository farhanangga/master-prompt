import { DOCUMENT, Injectable, computed, effect, inject, signal } from '@angular/core';
import { Session } from './session.service';

// { "email@akun": true } = akun tersebut memakai dark mode
const KEY = 'mp-theme';

@Injectable({ providedIn: 'root' })
export class Theme {
  private session = inject(Session);
  private prefs = signal<Record<string, boolean>>(this.read());
  /** pilihan milik akun yang sedang dipakai */
  dark = computed(() => !!this.prefs()[this.session.account()]);

  constructor() {
    const root = inject(DOCUMENT).documentElement;
    // halaman sebelum login selalu light
    effect(() => root.classList.toggle('dark', this.session.loggedIn() && this.dark()));
  }
  set(dark: boolean) {
    this.prefs.update(p => ({ ...p, [this.session.account()]: dark }));
    try { localStorage.setItem(KEY, JSON.stringify(this.prefs())); } catch { /* abaikan */ }
  }
  private read(): Record<string, boolean> {
    try { return JSON.parse(localStorage.getItem(KEY) ?? '{}') ?? {}; } catch { return {}; }
  }
}
