import { Injectable, signal } from '@angular/core';
import { Comment } from '../data/comments.data';

export type { Comment };
const KEY = 'mp-comments';

// Komentar user disimpan di browser; ganti dengan API saat backend sudah ada
@Injectable({ providedIn: 'root' })
export class CommentStore {
  own = signal<Comment[]>(this.read());

  /** false kalau penyimpanan browser penuh atau diblokir */
  add(c: Comment) {
    const next = [...this.read(), c];
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { return false; }
    this.own.set(next);
    return true;
  }
  private read(): Comment[] {
    try { return JSON.parse(localStorage.getItem(KEY) ?? '[]'); } catch { return []; }
  }
}
