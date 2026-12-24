import { Injectable, computed, signal } from '@angular/core';
import { PROMPTS } from '../data/prompt.data';
import { Prompt } from '../models/prompt.model';

const KEY = 'mp-posts';

// Postingan user disimpan di browser; ganti dengan API saat backend sudah ada
@Injectable({ providedIn: 'root' })
export class PromptStore {
  private own = signal<Prompt[]>(this.read());
  all = computed(() => [...this.own(), ...PROMPTS]);

  /** false kalau penyimpanan browser penuh atau diblokir */
  add(p: Prompt) { return this.write([p, ...this.own()]); }
  remove(id: number) { return this.write(this.own().filter(p => p.id !== id)); }

  private write(list: Prompt[]) {
    try { localStorage.setItem(KEY, JSON.stringify(list)); } catch { return false; }
    this.own.set(list);
    return true;
  }
  private read(): Prompt[] {
    try {
      const list: Prompt[] = JSON.parse(localStorage.getItem(KEY) ?? '[]');
      return list.map(p => ({ ...p, tools: p.tools ?? [(p as Prompt & { tool?: string }).tool ?? 'ChatGPT'], days: Math.floor((Date.now() - (p.created ?? 0)) / 86_400_000) }));
    } catch { return []; }
  }
}
