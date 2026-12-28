import { DOCUMENT, Injectable, computed, effect, inject, signal } from '@angular/core';
import { Session } from './session.service';

export type ThemeMode = 'system' | 'light' | 'dark';

// { "email@akun": "dark" } = pilihan tema tiap akun (data lama berupa true/false)
const KEY = 'mp-theme';

@Injectable({ providedIn: 'root' })
export class Theme {
  private session = inject(Session);
  private doc = inject(DOCUMENT);
  private prefs = signal<Record<string, ThemeMode | boolean>>(this.read());
  // tidak tersedia saat render di server
  private media = this.doc.defaultView?.matchMedia?.('(prefers-color-scheme: dark)');
  private systemDark = signal(this.media?.matches ?? false);

  /** pilihan milik akun yang sedang dipakai, bawaan: ikut browser */
  mode = computed<ThemeMode>(() => {
    const p = this.prefs()[this.session.account()];
    if (typeof p === 'boolean') return p ? 'dark' : 'light';
    return p ?? 'system';
  });

  constructor() {
    // langsung berubah saat tema Chrome/perangkat diganti
    this.media?.addEventListener('change', e => this.systemDark.set(e.matches));
    effect(() => {
      // sebelum login selalu ikut browser
      const mode = this.session.loggedIn() ? this.mode() : 'system';
      this.doc.documentElement.classList.toggle('dark', mode === 'system' ? this.systemDark() : mode === 'dark');
    });
  }
  set(mode: ThemeMode) {
    this.prefs.update(p => ({ ...p, [this.session.account()]: mode }));
    try { localStorage.setItem(KEY, JSON.stringify(this.prefs())); } catch { /* abaikan */ }
  }
  private read(): Record<string, ThemeMode | boolean> {
    try { return JSON.parse(localStorage.getItem(KEY) ?? '{}') ?? {}; } catch { return {}; }
  }
}
