import { Injectable, computed, signal } from '@angular/core';
import { PROMPTS } from '../data/prompt.data';
import { Prompt } from '../models/prompt.model';

const KEY = 'mp-posts';

// Postingan user disimpan di browser; ganti dengan API saat backend sudah ada
@Injectable({ providedIn: 'root' })
export class PromptStore {
  private own = signal<Prompt[]>(this.read());
  // perubahan pada data contoh (edit, arsip, hapus)
  private changes = signal<Record<number, Partial<Prompt>>>(this.readChanges());
  everything = computed(() => [...this.own(), ...PROMPTS.map(p => ({ ...p, ...this.changes()[p.id] }))].filter(p => !p.deleted));
  /** yang tampil ke publik: tanpa arsip */
  all = computed(() => this.everything().filter(p => !p.archived));
  archived = computed(() => this.everything().filter(p => p.archived && this.isMine(p)));

  isMine(p: Prompt) { return !!p.mine || p.author === 'Raka'; }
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
