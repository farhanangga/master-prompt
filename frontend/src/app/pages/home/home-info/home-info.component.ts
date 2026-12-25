import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CATEGORIES } from '../../../core/data/prompt.data';
import { PromptStore } from '../../../core/services/prompt-store.service';

const ABOUT: Record<string, string> = {
  Image: 'Portraits, product shots and illustration styles.',
  Coding: 'Code review, debugging and refactoring.',
  Marketing: 'Content calendars, captions and campaign ideas.',
  Writing: 'Stories, articles and everyday copy.',
  Video: 'Storyboards, hooks and scripts.',
};

// Section informasi di landing page (hanya untuk tamu)
@Component({
  selector: 'app-home-info',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './home-info.component.html',
})
export class HomeInfo {
  private store = inject(PromptStore);
  product = signal('');
  audience = signal('');
  open = signal('Image');
  asked = signal<string[]>([]);
  // contoh prompt tiap kategori, bagian [kurung] dipisah supaya bisa disorot
  categories = computed(() => CATEGORIES.slice(1).map(name => {
    const list = this.store.all().filter(p => p.category === name);
    return { name, about: ABOUT[name], total: list.length, parts: (list.at(-1)?.text ?? '').split(/(\[[^\]]+\])/) };
  }));

  ask(q: string) { this.asked.update(a => a.includes(q) ? a : [...a, q]); }
  answer(q: string) { return this.faqs.find(f => f.q === q)?.a; }

  faqs = [
    { q: 'Do I need an account?', a: 'You can browse, search and open prompts without one. Sign in to copy, save, like or post prompts.' },
    { q: 'Which AI tools can I use?', a: 'Prompts are tagged for ChatGPT, Claude or Gemini. ChatGPT and Claude open with the prompt filled in. For Gemini, the prompt is copied so you can paste it.' },
    { q: 'What do the [square brackets] mean?', a: 'They mark the parts you should replace with your own details, such as your product, topic or audience.' },
    { q: 'What languages are the prompts in?', a: 'Each prompt is marked as English or Indonesian.' },
    { q: 'Can I post my own prompt?', a: 'Yes. Sign in, then add a result image, a title, the prompt, its category, AI tools and language.' },
  ];
}
