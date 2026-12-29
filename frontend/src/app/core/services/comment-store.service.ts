import { Injectable, inject, signal } from '@angular/core';
import { Comment } from '../data/comments.data';
import { api } from './api';
import { Session } from './session.service';

export type { Comment };
const KEY = 'mp-comments';

// Komentar berasal dari server. Akun demo menyimpannya di browser.
@Injectable({ providedIn: 'root' })
export class CommentStore {
  private session = inject(Session);
  private local = signal<Comment[]>(this.read());
  private remote = signal<Comment[]>([]);
  own = () => this.session.live() ? this.remote() : this.local();

  async load(post: number) {
    const { data, error } = await api<Comment[]>(`/posts/${post}/comments`);
    if (!error) this.remote.update(all => [...all.filter(c => c.post !== post), ...data]);
  }
  async add(c: Comment): Promise<{ id: string; error: string }> {
    if (this.session.live()) {
      const { data, error } = await api<Comment>(`/posts/${c.post}/comments`, 'POST', { text: c.text, parent: c.parent ?? '' });
      if (error) return { id: '', error };
      this.remote.update(all => [...all, data]);
      return { id: data.id, error: '' };
    }
    const next = [...this.read(), c];
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { return { id: '', error: 'Browser storage is full.' }; }
    this.local.set(next);
    return { id: c.id, error: '' };
  }
  /** hapus komentar beserta balasannya; mengembalikan pesan kesalahan, atau '' */
  async remove(id: string): Promise<string> {
    if (this.session.live()) {
      const { error } = await api(`/comments/${id}`, 'DELETE');
      if (!error) this.remote.update(all => this.without(all, id));
      return error;
    }
    const next = this.without(this.read(), id);
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { return 'Browser storage is full.'; }
    this.local.set(next);
    return '';
  }
  private without(list: Comment[], id: string) {
    const gone = new Set([id]);
    // ulangi sampai tidak ada lagi balasan dari komentar yang dihapus
    for (let size = 0; size !== gone.size;) {
      size = gone.size;
      for (const c of list) if (c.parent && gone.has(c.parent)) gone.add(c.id);
    }
    return list.filter(c => !gone.has(c.id));
  }
  private read(): Comment[] {
    try { return JSON.parse(localStorage.getItem(KEY) ?? '[]'); } catch { return []; }
  }
}
