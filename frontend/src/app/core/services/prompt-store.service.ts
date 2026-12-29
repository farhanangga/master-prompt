import { Injectable, computed, inject, signal } from '@angular/core';
import { PROMPTS } from '../data/prompt.data';
import { Prompt } from '../models/prompt.model';
import { DEMO_ID, Session } from './session.service';

const KEY = 'mp-posts';
const VIEW_WINDOW = 24 * 60 * 60 * 1000;
type ViewLog = Record<number, { total: number; seen: Record<string, number> }>;

// Postingan user disimpan di browser; ganti dengan API saat backend sudah ada
@Injectable({ providedIn: 'root' })
export class PromptStore {
  private session = inject(Session);
  private own = signal<Prompt[]>(this.read());
  // perubahan pada data contoh (edit, arsip, hapus)
  private changes = signal<Record<number, Partial<Prompt>>>(this.readChanges());
  everything = computed(() => [...this.own().map(p => this.withAuthor(p)), ...PROMPTS.map(p => ({ ...p, ...this.changes()[p.id] }))].filter(p => !p.deleted));
  /** yang tampil ke publik: tanpa arsip */
  all = computed(() => this.everything().filter(p => !p.archived));
  archived = computed(() => this.everything().filter(p => p.archived && this.isMine(p)));

  /** akun pemilik postingan; data lama dan contoh milik Raka masuk akun demo */
  ownerOf(p: Prompt) { return p.owner ?? (p.mine || p.author === 'Raka' ? DEMO_ID : undefined); }
  isMine(p: Prompt) { return this.ownerOf(p) === this.session.account(); }
  // nama penulis mengikuti username akun saat ini
  private withAuthor(p: Prompt) {
    const name = this.session.accounts()[this.ownerOf(p) ?? '']?.user.username;
    return name ? { ...p, author: name.charAt(0).toUpperCase() + name.slice(1) } : p;
  }
  /** jumlah like: angka awal postingan + akun di browser ini yang menyukainya */
  likes(p: Prompt) { return p.likes + Object.values(this.session.accounts()).filter(a => a.liked.includes(p.id)).length; }

  // { idPost: { total: tambahan view, seen: { penonton: waktu terakhir dihitung } } }
  private viewLog = signal<ViewLog>(this.readViews());
  views(p: Prompt) {
    const base = parseFloat(p.views) * (p.views.endsWith('k') ? 1000 : 1);
    return Math.round(base) + (this.viewLog()[p.id]?.total ?? 0);
  }
  viewsLabel(p: Prompt) {
    const n = this.views(p);
    return n < 10_000 ? n.toLocaleString('en-US') : (n / 1000).toFixed(1) + 'k';
  }
  /** satu penonton dihitung sekali per 24 jam untuk tiap postingan; pemilik tidak dihitung */
  addView(p: Prompt) {
    const viewer = this.session.loggedIn() ? this.session.account() : 'guest';
    if (this.session.loggedIn() && this.isMine(p)) return;
    // baca ulang dari penyimpanan supaya hitungan dari tab lain tidak tertimpa
    const log = { ...this.viewLog(), ...this.readViews() };
    const entry = log[p.id] ?? { total: 0, seen: {} };
    const now = Date.now();
    if (now - (entry.seen[viewer] ?? 0) < VIEW_WINDOW) return;
    log[p.id] = { total: entry.total + 1, seen: { ...entry.seen, [viewer]: now } };
    this.viewLog.set(log);
    try { localStorage.setItem(KEY + '-views', JSON.stringify(log)); } catch { /* abaikan */ }
  }
  private readViews(): ViewLog {
    try { return JSON.parse(localStorage.getItem(KEY + '-views') ?? '{}') ?? {}; } catch { return {}; }
  }

  /** false kalau penyimpanan browser penuh atau diblokir */
  add(p: Prompt) { return this.write([p, ...this.own()]); }
  update(id: number, patch: Partial<Prompt>) {
    if (this.own().some(p => p.id === id)) return this.write(this.own().map(p => p.id === id ? { ...p, ...patch } : p));
    const next = { ...this.changes(), [id]: { ...this.changes()[id], ...patch } };
    try { localStorage.setItem(KEY + '-changes', JSON.stringify(next)); } catch { return false; }
    this.changes.set(next);
    return true;
  }
  remove(id: number) {
    return this.own().some(p => p.id === id) ? this.write(this.own().filter(p => p.id !== id)) : this.update(id, { deleted: true });
  }

  private write(list: Prompt[]) {
    try { localStorage.setItem(KEY, JSON.stringify(list)); } catch { return false; }
    this.own.set(list);
    return true;
  }
  private readChanges(): Record<number, Partial<Prompt>> {
    try { return JSON.parse(localStorage.getItem(KEY + '-changes') ?? '{}'); } catch { return {}; }
  }
  private read(): Prompt[] {
    try {
      const list: Prompt[] = JSON.parse(localStorage.getItem(KEY) ?? '[]');
      return list.map(p => ({ ...p, tools: p.tools ?? [(p as Prompt & { tool?: string }).tool ?? 'ChatGPT'], days: Math.floor((Date.now() - (p.created ?? 0)) / 86_400_000) }));
    } catch { return []; }
  }
}
