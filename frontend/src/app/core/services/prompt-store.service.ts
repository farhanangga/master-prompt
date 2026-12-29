import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { PROMPTS } from '../data/prompt.data';
import { Prompt } from '../models/prompt.model';
import { all, api } from './api';
import { DEMO_ID, Session } from './session.service';

type ServerPost = Prompt & { liked: boolean; saved: boolean; authorPhoto: string };

const KEY = 'mp-posts';
const FULL = 'Browser storage is full.';
const VIEW_WINDOW = 24 * 60 * 60 * 1000;
type ViewLog = Record<number, { total: number; seen: Record<string, number> }>;

// Postingan berasal dari server. Akun demo memakai data contoh di browser.
@Injectable({ providedIn: 'root' })
export class PromptStore {
  private session = inject(Session);
  private own = signal<Prompt[]>(this.read());
  // perubahan pada data contoh (edit, arsip, hapus)
  private changes = signal<Record<number, Partial<Prompt>>>(this.readChanges());
  private remote = signal<ServerPost[]>([]);
  loading = signal(true);
  private job = 0;
  private loaded = () => {};
  private first = new Promise<void>(done => this.loaded = done);
  everything = computed<Prompt[]>(() => this.session.live() ? this.remote()
    : [...this.own().map(p => this.withAuthor(p)), ...PROMPTS.map(p => ({ ...p, ...this.changes()[p.id] }))].filter(p => !p.deleted));
  /** yang tampil ke publik: tanpa arsip */
  all = computed(() => this.everything().filter(p => !p.archived));
  archived = computed(() => this.everything().filter(p => p.archived && this.isMine(p)));

  constructor() {
    // muat ulang saat akun atau username berganti
    const key = computed(() => `${this.session.live()}|${this.session.loggedIn()}|${this.session.account()}|${this.session.user().username}`);
    effect(() => { key(); untracked(() => this.reload()); });
  }
  /** selesai setelah data server pertama diterima */
  ready() { return this.first; }
  reload() { return this.load(); }
  private async load() {
    const job = ++this.job;
    if (typeof window === 'undefined' || !this.session.live()) { this.done(); return; }
    const signedIn = this.session.loggedIn();
    const [open, hidden] = await Promise.all([all<ServerPost>('/posts'),
      signedIn ? all<ServerPost>('/posts?list=archived') : Promise.resolve({ data: [] as ServerPost[], error: '' })]);
    if (job !== this.job) return;
    if (!open.error && !hidden.error) {
      const list = [...open.data, ...hidden.data];
      this.remote.set(list);
      this.seen.set({});
      this.session.remember(list.map(p => ({ username: p.author.toLowerCase(), photo: p.authorPhoto })));
      if (signedIn) this.session.hydrate(list.filter(p => p.liked).map(p => p.id), list.filter(p => p.saved).map(p => p.id));
    }
    this.done();
  }
  private done() { this.loading.set(false); this.loaded(); }

  /** akun pemilik postingan; data lama dan contoh milik Raka masuk akun demo */
  ownerOf(p: Prompt) {
    if (this.session.live()) return p.mine ? this.session.account() : 'user:' + p.author.toLowerCase();
    return p.owner ?? (p.mine || p.author === 'Raka' ? DEMO_ID : undefined);
  }
  isMine(p: Prompt) { return this.ownerOf(p) === this.session.account(); }
  // nama penulis mengikuti username akun saat ini
  private withAuthor(p: Prompt) {
    const name = this.session.accounts()[this.ownerOf(p) ?? '']?.user.username;
    return name ? { ...p, author: name.charAt(0).toUpperCase() + name.slice(1) } : p;
  }
  /** jumlah like: angka awal postingan + akun di browser ini yang menyukainya */
  likes(p: Prompt) {
    if (this.session.live()) return p.likes - ((p as ServerPost).liked ? 1 : 0) + (this.session.loggedIn() && this.session.liked().includes(p.id) ? 1 : 0);
    return p.likes + Object.values(this.session.accounts()).filter(a => a.liked.includes(p.id)).length;
  }

  // { idPost: { total: tambahan view, seen: { penonton: waktu terakhir dihitung } } }
  private viewLog = signal<ViewLog>(this.readViews());
  private seen = signal<Record<number, number>>({});
  views(p: Prompt) {
    if (this.session.live()) return this.seen()[p.id] ?? Number(p.views);
    const base = parseFloat(p.views) * (p.views.endsWith('k') ? 1000 : 1);
    return Math.round(base) + (this.viewLog()[p.id]?.total ?? 0);
  }
  viewsLabel(p: Prompt) {
    const n = this.views(p);
    return n < 10_000 ? n.toLocaleString('en-US') : (n / 1000).toFixed(1) + 'k';
  }
  /** satu penonton dihitung sekali per 24 jam untuk tiap postingan; pemilik tidak dihitung */
  addView(p: Prompt) {
    if (this.session.live()) { this.countView(p.id); return; }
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

  private async countView(id: number) {
    if ((await api(`/posts/${id}/view`, 'POST')).error) return;
    const { data, error } = await api<Prompt>(`/posts/${id}`);
    if (!error) this.seen.update(all => ({ ...all, [id]: Number(data.views) }));
  }

  // add, update, dan remove mengembalikan pesan kesalahan, atau '' kalau berhasil.
  async add(p: Prompt) {
    if (!this.session.live()) return this.write([p, ...this.own()]) ? '' : FULL;
    return this.send('/posts', 'POST', p);
  }
  async update(id: number, patch: Partial<Prompt>) {
    if (!this.session.live()) return this.updateLocal(id, patch) ? '' : FULL;
    if (patch.archived !== undefined) {
      const { error } = await api(`/posts/${id}/archive`, patch.archived ? 'PUT' : 'DELETE');
      if (!error) await this.reload();
      return error;
    }
    return this.send(`/posts/${id}`, 'PUT', { ...this.everything().find(p => p.id === id)!, ...patch });
  }
  async remove(id: number) {
    if (!this.session.live()) {
      const ok = this.own().some(p => p.id === id) ? this.write(this.own().filter(p => p.id !== id)) : this.updateLocal(id, { deleted: true });
      return ok ? '' : FULL;
    }
    const { error } = await api(`/posts/${id}`, 'DELETE');
    if (!error) await this.reload();
    return error;
  }
  private async send(path: string, method: string, p: Prompt) {
    let image = p.image;
    if (image.startsWith('data:')) {
      const form = new FormData();
      form.append('file', await (await fetch(image)).blob());
      const up = await api<{ url: string }>('/uploads', 'POST', form);
      if (up.error) return up.error;
      image = up.data.url;
    }
    const { title, description, text, category, language, tools, tags, view } = p;
    const { error } = await api(path, method, { title, description, text, category, language, tools, tags, view, image });
    if (!error) await this.reload();
    return error;
  }

  private updateLocal(id: number, patch: Partial<Prompt>) {
    if (this.own().some(p => p.id === id)) return this.write(this.own().map(p => p.id === id ? { ...p, ...patch } : p));
    const next = { ...this.changes(), [id]: { ...this.changes()[id], ...patch } };
    try { localStorage.setItem(KEY + '-changes', JSON.stringify(next)); } catch { return false; }
    this.changes.set(next);
    return true;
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
