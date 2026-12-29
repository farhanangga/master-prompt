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
  private read(): Comment[] {
    try { return JSON.parse(localStorage.getItem(KEY) ?? '[]'); } catch { return []; }
  }
}
