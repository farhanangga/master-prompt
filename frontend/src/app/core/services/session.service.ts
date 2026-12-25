import { Injectable, signal } from '@angular/core';

export interface User { name: string; username: string; bio: string; location: string; website: string; joined: string; photo: string; }

// Data demo: ganti dengan API saat backend sudah ada
const DEMO: User = {
  name: 'Raka Pratama', username: 'raka', bio: 'I write prompts for images and code, and share the ones that work.',
  location: 'Bandung, Indonesia', website: 'kawangroup.example', joined: 'March 2026', photo: '',
};
const KEY = 'mp-session';

@Injectable({ providedIn: 'root' })
export class Session {
  loggedIn = signal(false);
  user = signal(DEMO);
  /** penanda akun (email), dipakai untuk pengaturan per akun */
  account = signal('demo');
  saved = signal<number[]>([2, 7, 13]);
  liked = signal<number[]>([1, 4, 8, 10]);

  following = signal<string[]>([]);

  constructor() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY) ?? 'null');
      if (s) { this.loggedIn.set(s.loggedIn); this.user.set(s.user); this.saved.set(s.saved); this.liked.set(s.liked); this.following.set(s.following ?? []); this.account.set(s.account ?? 'demo'); }
    } catch { /* SSR atau storage diblokir */ }
  }
  private persist() {
    try {
      localStorage.setItem(KEY, JSON.stringify({ loggedIn: this.loggedIn(), user: this.user(), saved: this.saved(), liked: this.liked(), following: this.following(), account: this.account() }));
    } catch { /* abaikan */ }
  }
  profileLink(author: string, mine?: boolean) {
    const own = mine || author === 'Raka' || author === this.user().username;
    return ['/', own ? this.user().username : author.toLowerCase()];
  }
  login(email: string, name?: string) {
    this.account.set(email.trim().toLowerCase() || 'demo');
    if (name) this.update({ name });
    this.loggedIn.set(true);
    this.persist();
  }
  logout() { this.loggedIn.set(false); this.persist(); }
  update(data: Partial<User>) { this.user.update(u => ({ ...u, ...data })); this.persist(); }
  follow(name: string) {
    this.following.update(a => a.includes(name) ? a.filter(x => x !== name) : [...a, name]);
    this.persist();
  }
  toggle(list: 'saved' | 'liked', id: number) {
    this[list].update(a => a.includes(id) ? a.filter(x => x !== id) : [...a, id]);
    this.persist();
  }
}
