import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { RESERVED, User } from '../data/users';
import { followKey } from '../data/people';
import { all, api } from './api';
import { Toast } from './toast.service';

export type { User };

// akun contoh yang memiliki data demo (postingan Raka)
export const DEMO_ID = 'demo';
const DEMO: User = {
  name: 'Raka Pratama', username: 'raka', bio: 'I write prompts for images and code, and share the ones that work.',
  location: 'Bandung, Indonesia', website: 'kawangroup.example', joined: 'March 2026', photo: '',
};

export interface Account { user: User; saved: number[]; liked: number[]; following: string[]; email?: string;
  /** kosong atau false: daftar hanya terlihat oleh pemilik akun */
  showSaved?: boolean; showLiked?: boolean; }

const SESSION = 'mp-session';
const ACCOUNTS = 'mp-accounts';
// akun dari server disimpan dengan awalan ini; akun lama buatan browser diabaikan
const SERVER = 'srv-';
const usable = (all: Record<string, Account>) => Object.fromEntries(Object.entries(all).filter(([id]) => id === DEMO_ID || id.startsWith(SERVER)));
type Me = User & { id: number; email: string; showSaved: boolean; showLiked: boolean };
export interface Person { username: string; name?: string; photo: string; }
const demoAccount = (): Account => ({ user: DEMO, saved: [2, 7, 13], liked: [1, 4, 8, 10], following: [] });

// Data akun berasal dari server. Hanya akun demo yang seluruhnya disimpan di browser.
@Injectable({ providedIn: 'root' })
export class Session {
  private router = inject(Router);
  private toast = inject(Toast);
  /** nama dan foto orang lain yang sudah diterima dari server */
  people = signal<Record<string, Person>>({});
  loggedIn = signal(false);
  /** ID tetap akun yang sedang dipakai; tidak berubah walaupun email diganti */
  account = signal(DEMO_ID);
  accounts = signal<Record<string, Account>>({ [DEMO_ID]: demoAccount() });

  private current = computed(() => this.accounts()[this.account()] ?? this.accounts()[DEMO_ID]);
  user = computed(() => this.current().user);
  saved = computed(() => this.current().saved);
  liked = computed(() => this.current().liked);
  following = computed(() => this.current().following);
  showSaved = computed(() => !!this.current().showSaved);
  showLiked = computed(() => !!this.current().showLiked);
  /** false hanya untuk akun demo: data diambil dari server */
  live = computed(() => !(this.loggedIn() && this.account() === DEMO_ID));
  /** kosong untuk akun demo */
  email = computed(() => this.emailOf(this.account()));

  constructor() {
    try {
      const stored: Record<string, Account> = JSON.parse(localStorage.getItem(ACCOUNTS) ?? '{}');
      const s = JSON.parse(localStorage.getItem(SESSION) ?? 'null');
      // versi lama menyimpan profil di dalam sesi: pindahkan ke akun demo
      if (s?.user && !stored[DEMO_ID]) stored[DEMO_ID] = { user: s.user, saved: s.saved ?? [], liked: s.liked ?? [], following: s.following ?? [] };
      this.accounts.set(usable({ [DEMO_ID]: demoAccount(), ...stored }));
      if (s) {
        this.account.set(this.accounts()[s.account] ? s.account : DEMO_ID);
        // sesi dari versi lama (akun buatan browser) harus masuk ulang
        this.loggedIn.set(s.loggedIn && !!this.accounts()[s.account ?? DEMO_ID]);
        this.persistSession();
        if (s.user) this.save(DEMO_ID, this.accounts()[DEMO_ID]);
      }
    } catch { /* SSR atau storage diblokir */ }
    if (typeof window !== 'undefined' && this.loggedIn() && this.account() !== DEMO_ID) this.refresh();
  }

  private emailOf(id: string) { return this.accounts()[id]?.email ?? ''; }
  usernameTaken(username: string, except?: string) {
    if (RESERVED.includes(username) || (username === 'raka' && except !== DEMO_ID)) return true;
    if (this.account() !== DEMO_ID) return false; // server yang memastikan
    return Object.entries(this.accounts()).some(([id, a]) => id !== except && a.user.username === username);
  }
  findByUsername(username: string) {
    return Object.entries(this.accounts()).find(([, a]) => a.user.username === username);
  }

  // Semua fungsi di bawah mengembalikan pesan kesalahan, atau '' kalau berhasil.
  async register(d: { email: string; password: string; name: string; username: string; code: string }) {
    const { error } = await api('/auth/register', 'POST', d);
    return error || this.open();
  }
  async signIn(email: string, password: string) {
    const { error } = await api('/auth/login', 'POST', { email, password });
    return error || this.open();
  }
  async resetPassword(email: string, password: string, code: string) {
    const { error } = await api('/auth/reset-password', 'POST', { email, password, code });
    return error || this.open();
  }
  async changeEmail(email: string, password: string, code: string) {
    const { status, error } = await api('/auth/change-email', 'POST', { email, password, code });
    if (!error) this.change(a => ({ ...a, email }));
    return { status, error };
  }
  async changePassword(current: string, password: string) {
    return (await api('/auth/change-password', 'POST', { current, password })).error;
  }
  /** ambil akun yang sedang masuk lalu mulai sesi */
  private async open() {
    const { data, error } = await api<Me>('/me');
    if (error) return error;
    this.start(this.apply(data));
    this.loadFollowing();
    return '';
  }
  private apply({ id, email, name, username, bio, location, website, joined, photo, showSaved, showLiked }: Me) {
    const key = SERVER + id;
    const local = this.accounts()[key] ?? { saved: [], liked: [], following: [] };
    this.save(key, { ...local, email, showSaved, showLiked, user: { name, username, bio, location, website, joined, photo } });
    return key;
  }
  // pastikan cookie sesi masih berlaku saat aplikasi dibuka
  private async refresh() {
    const account = this.account();
    const { status, data } = await api<Me>('/me');
    if (account !== this.account() || !this.loggedIn()) return;
    if (status === 200 && SERVER + data.id === account) { this.apply(data); this.loadFollowing(); }
    else if (status === 200 || status === 401) { this.loggedIn.set(false); this.persistSession(); this.router.navigateByUrl('/signin'); }
  }
  signInDemo() { this.start(DEMO_ID); }
  remember(list: Person[]) {
    this.people.update(all => {
      const next = { ...all };
      for (const p of list) next[p.username] = { ...next[p.username], ...p };
      return next;
    });
  }
  private async loadFollowing() {
    const account = this.account();
    const { data, error } = await all<Person>(`/users/${this.user().username}/following`);
    if (error || account !== this.account()) return;
    this.remember(data);
    this.change(a => ({ ...a, following: data.map(p => followKey(p.username)) }));
  }
  /** like dan save milik akun ini, sesuai data server */
  hydrate(liked: number[], saved: number[]) { this.change(a => ({ ...a, liked, saved })); }

  logout() {
    if (this.account() !== DEMO_ID) api('/auth/logout', 'POST');
    this.loggedIn.set(false);
    this.persistSession();
  }

  /** foto profil penulis; kosong kalau belum punya (tampilkan huruf awal) */
  photoOf(author: string) {
    if (this.live()) {
      const name = author.toLowerCase();
      return this.loggedIn() && name === this.user().username ? this.user().photo : this.people()[name]?.photo ?? '';
    }
    // 'Raka' = akun demo, walaupun usernamenya sudah diganti
    const account = author === 'Raka' ? this.accounts()[DEMO_ID] : this.findByUsername(author.toLowerCase())?.[1];
    return account?.user.photo ?? '';
  }

  profileLink(author: string) {
    // postingan contoh milik akun demo, walaupun usernamenya sudah diganti
    return ['/', !this.live() && author === 'Raka' ? this.accounts()[DEMO_ID].user.username : author.toLowerCase()];
  }
  async update(data: Partial<User>) {
    if (this.account() !== DEMO_ID) {
      const patch = { ...data };
      if (patch.photo?.startsWith('data:')) {
        const form = new FormData();
        form.append('file', await (await fetch(patch.photo)).blob());
        const up = await api<{ url: string }>('/uploads', 'POST', form);
        if (up.error) return up.error;
        patch.photo = up.data.url;
      }
      const { data: me, error } = await api<Me>('/me', 'PATCH', patch);
      if (error) return error;
      // server memberi nama file tetap, juga saat username berubah
      data = { ...patch, photo: me.photo };
    }
    const old = this.user().username;
    this.change(a => ({ ...a, user: { ...a.user, ...data } }));
    // akun demo selalu di-follow dengan kunci 'Raka'
    if (!data.username || data.username === old || this.account() === DEMO_ID) return '';
    const [from, to] = [followKey(old), followKey(data.username)];
    for (const [id, a] of Object.entries(this.accounts()))
      if (a.following.includes(from)) this.save(id, { ...a, following: a.following.map(x => x === from ? to : x) });
    return '';
  }
  follow(name: string) {
    const flip = () => this.change(a => ({ ...a, following: a.following.includes(name) ? a.following.filter(x => x !== name) : [...a.following, name] }));
    const method = this.following().includes(name) ? 'DELETE' : 'PUT';
    flip();
    if (this.live()) this.sync(`/users/${name.toLowerCase()}/follow`, method, undefined, flip);
  }
  toggle(list: 'saved' | 'liked', id: number) {
    const flip = () => this.change(a => ({ ...a, [list]: a[list].includes(id) ? a[list].filter(x => x !== id) : [...a[list], id] }));
    const method = this[list]().includes(id) ? 'DELETE' : 'PUT';
    flip();
    if (this.live()) this.sync(`/posts/${id}/${list === 'liked' ? 'like' : 'save'}`, method, undefined, flip);
  }

  togglePrivacy(key: 'showSaved' | 'showLiked') {
    const flip = () => this.change(a => ({ ...a, [key]: !a[key] }));
    flip();
    if (this.live()) this.sync('/me', 'PATCH', { [key]: this.current()[key] }, flip);
  }
  // tampilan diubah dulu; kalau server menolak, dikembalikan
  private async sync(path: string, method: string, body: unknown, undo: () => void) {
    const { error } = await api(path, method, body);
    if (error) { undo(); this.toast.show(error); }
  }

  private start(id: string) { this.account.set(id); this.loggedIn.set(true); this.persistSession(); }
  private change(fn: (a: Account) => Account) { this.save(this.account(), fn(this.current())); }
  private save(id: string, account: Account) {
    let stored = this.accounts();
    // baca ulang agar akun yang dibuat di tab lain tidak tertimpa
    try { stored = { ...stored, ...JSON.parse(localStorage.getItem(ACCOUNTS) ?? '{}') }; } catch { /* abaikan */ }
    const next: Record<string, Account> = { ...stored, [id]: account };
    let ok = true;
    try { localStorage.setItem(ACCOUNTS, JSON.stringify(next)); } catch { ok = false; }
    this.accounts.set(usable(next));
    return ok;
  }
  private persistSession() {
    try { localStorage.setItem(SESSION, JSON.stringify({ loggedIn: this.loggedIn(), account: this.account() })); } catch { /* abaikan */ }
  }
}
