import { Injectable, computed, signal } from '@angular/core';
import { RESERVED, User } from '../data/users';
import { followKey } from '../data/people';
import { hashPassword, randomSalt } from './password';

export type { User };

// akun contoh yang memiliki data demo (postingan Raka)
export const DEMO_ID = 'demo';
const DEMO: User = {
  name: 'Raka Pratama', username: 'raka', bio: 'I write prompts for images and code, and share the ones that work.',
  location: 'Bandung, Indonesia', website: 'kawangroup.example', joined: 'March 2026', photo: '',
};

export interface Account { user: User; saved: number[]; liked: number[]; following: string[]; email?: string; salt?: string; hash?: string;
  /** kosong atau false: daftar hanya terlihat oleh pemilik akun */
  showSaved?: boolean; showLiked?: boolean; }

const SESSION = 'mp-session';
const ACCOUNTS = 'mp-accounts';
const demoAccount = (): Account => ({ user: DEMO, saved: [2, 7, 13], liked: [1, 4, 8, 10], following: [] });

// Data demo di browser; ganti dengan API saat backend sudah ada
@Injectable({ providedIn: 'root' })
export class Session {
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
  /** kosong untuk akun demo */
  email = computed(() => this.emailOf(this.account()));

  constructor() {
    try {
      const stored: Record<string, Account> = JSON.parse(localStorage.getItem(ACCOUNTS) ?? '{}');
      const s = JSON.parse(localStorage.getItem(SESSION) ?? 'null');
      // versi lama menyimpan profil di dalam sesi: pindahkan ke akun demo
      if (s?.user && !stored[DEMO_ID]) stored[DEMO_ID] = { user: s.user, saved: s.saved ?? [], liked: s.liked ?? [], following: s.following ?? [] };
      this.accounts.set({ [DEMO_ID]: demoAccount(), ...stored });
      if (s) {
        this.account.set(this.accounts()[s.account] ? s.account : DEMO_ID);
        this.loggedIn.set(s.loggedIn);
        this.persistSession();
        if (s.user) this.save(DEMO_ID, this.accounts()[DEMO_ID]);
      }
    } catch { /* SSR atau storage diblokir */ }
  }

  // akun lama memakai email sebagai ID, jadi belum punya field email
  private emailOf(id: string) { return id === DEMO_ID ? '' : this.accounts()[id]?.email ?? id; }
  idByEmail(email: string) {
    const e = email.trim().toLowerCase();
    return e ? Object.keys(this.accounts()).find(id => this.emailOf(id) === e) : undefined;
  }
  emailTaken(email: string) { return !!this.idByEmail(email); }
  async checkPassword(password: string) {
    const a = this.accounts()[this.account()];
    return !!a?.salt && a.hash === await hashPassword(password, a.salt);
  }
  /** panggil hanya setelah email baru terverifikasi */
  changeEmail(email: string) {
    if (this.account() === DEMO_ID || this.emailTaken(email)) return false;
    return this.save(this.account(), { ...this.current(), email: email.trim().toLowerCase() });
  }
  usernameTaken(username: string, except?: string) {
    if (RESERVED.includes(username) || (username === 'raka' && except !== DEMO_ID)) return true;
    return Object.entries(this.accounts()).some(([id, a]) => id !== except && a.user.username === username);
  }
  findByUsername(username: string) {
    return Object.entries(this.accounts()).find(([, a]) => a.user.username === username);
  }

  /** membuat akun lalu langsung masuk; false kalau penyimpanan browser gagal */
  async register(d: { email: string; password: string; name: string; username: string }) {
    const email = d.email.trim().toLowerCase();
    const id = randomSalt();
    if (this.emailTaken(email) || this.usernameTaken(d.username)) return false;
    const salt = randomSalt();
    const joined = new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    const account: Account = {
      user: { name: d.name, username: d.username, bio: '', location: '', website: '', joined, photo: '' },
      saved: [], liked: [], following: [], email, salt, hash: await hashPassword(d.password, salt),
    };
    if (!this.save(id, account)) return false;
    this.start(id);
    return true;
  }
  async signIn(email: string, password: string) {
    const id = this.idByEmail(email) ?? '';
    const a = this.accounts()[id];
    if (!a?.salt || a.hash !== await hashPassword(password, a.salt)) return false;
    this.start(id);
    return true;
  }
  /** ganti password akun terdaftar lalu langsung masuk; panggil hanya setelah email terverifikasi */
  async resetPassword(email: string, password: string) {
    const id = this.idByEmail(email) ?? '';
    const a = this.accounts()[id];
    if (!a) return false;
    const salt = randomSalt();
    if (!this.save(id, { ...a, salt, hash: await hashPassword(password, salt) })) return false;
    this.start(id);
    return true;
  }
  signInDemo() { this.start(DEMO_ID); }
  logout() { this.loggedIn.set(false); this.persistSession(); }

  /** foto profil penulis; kosong kalau belum punya (tampilkan huruf awal) */
  photoOf(author: string) {
    // 'Raka' = akun demo, walaupun usernamenya sudah diganti
    const account = author === 'Raka' ? this.accounts()[DEMO_ID] : this.findByUsername(author.toLowerCase())?.[1];
    return account?.user.photo ?? '';
  }

  profileLink(author: string) {
    // postingan contoh milik akun demo, walaupun usernamenya sudah diganti
    return ['/', author === 'Raka' ? this.accounts()[DEMO_ID].user.username : author.toLowerCase()];
  }
  update(data: Partial<User>) {
    const old = this.user().username;
    this.change(a => ({ ...a, user: { ...a.user, ...data } }));
    // akun demo selalu di-follow dengan kunci 'Raka'
    if (!data.username || data.username === old || this.account() === DEMO_ID) return;
    const [from, to] = [followKey(old), followKey(data.username)];
    for (const [id, a] of Object.entries(this.accounts()))
      if (a.following.includes(from)) this.save(id, { ...a, following: a.following.map(x => x === from ? to : x) });
  }
  follow(name: string) {
    this.change(a => ({ ...a, following: a.following.includes(name) ? a.following.filter(x => x !== name) : [...a.following, name] }));
  }
  toggle(list: 'saved' | 'liked', id: number) {
    this.change(a => ({ ...a, [list]: a[list].includes(id) ? a[list].filter(x => x !== id) : [...a[list], id] }));
  }

  togglePrivacy(key: 'showSaved' | 'showLiked') { this.change(a => ({ ...a, [key]: !a[key] })); }

  private start(id: string) { this.account.set(id); this.loggedIn.set(true); this.persistSession(); }
  private change(fn: (a: Account) => Account) { this.save(this.account(), fn(this.current())); }
  private save(id: string, account: Account) {
    let stored = this.accounts();
    // baca ulang agar akun yang dibuat di tab lain tidak tertimpa
    try { stored = { ...stored, ...JSON.parse(localStorage.getItem(ACCOUNTS) ?? '{}') }; } catch { /* abaikan */ }
    const next = { ...stored, [id]: account };
    let ok = true;
    try { localStorage.setItem(ACCOUNTS, JSON.stringify(next)); } catch { ok = false; }
    this.accounts.set(next);
    return ok;
  }
  private persistSession() {
    try { localStorage.setItem(SESSION, JSON.stringify({ loggedIn: this.loggedIn(), account: this.account() })); } catch { /* abaikan */ }
  }
}
