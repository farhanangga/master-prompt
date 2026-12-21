import { Component, computed, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PROMPTS } from './data';
import { PromptCard } from './prompt-card';
import { Appear } from './appear.directive';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [RouterLink, PromptCard, Appear],
  template: `
    <main>
      <section class="hero">
        <div class="aurora" aria-hidden="true"><i></i><i></i><i></i></div>
        <h1 appear>Find your best Prompt</h1>
        <p appear>Kumpulan prompt yang sedang trend. Pilih, salin, lalu pakai di AI favoritmu.</p>
        <a appear class="search" routerLink="/search">
          <span>Cari prompt: potret, coding, marketing…</span><b class="btn">Cari</b>
        </a>
      </section>

      <section class="grid">
        @for (p of visible(); track p.id) {
          <app-prompt-card appear [prompt]="p" [style.--delay]="($index % 4) * 90 + 'ms'" />
        }
      </section>

      <div class="more">
        @if (limit() < max) {
          <button class="btn big" (click)="limit.set(limit() + 20)">Show more</button>
        } @else {
          <button class="btn big">Sign in to show more</button>
        }
      </div>
    </main>
  `,
})
export class HomePage {
  readonly max = 100;
  limit = signal(20);
  visible = computed(() => PROMPTS.slice(0, this.limit()));
}
