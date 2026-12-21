import { Component, ElementRef, ViewChild, AfterViewInit, computed, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CATEGORIES, PROMPTS } from './data';
import { PromptCard } from './prompt-card';
import { Appear } from './appear.directive';

@Component({
  selector: 'app-search',
  standalone: true,
  imports: [RouterLink, PromptCard, Appear],
  template: `
    <main class="search-mode">
      <a routerLink="/" class="btn ghost">Kembali</a>
      <div class="search" appear>
        <input #box type="search" placeholder="Ketik kata kunci prompt" aria-label="Cari prompt"
               (input)="search(box.value)">
      </div>
      <div class="chips" appear>
        @for (c of categories; track c) {
          <button class="chip" [class.active]="c === category()" (click)="pick(c)">{{ c }}</button>
        }
      </div>

      <section class="grid">
        @for (p of results().slice(0, limit()); track p.id) {
          <app-prompt-card appear [prompt]="p" />
        } @empty {
          <p class="empty">Belum ada prompt yang cocok. Coba kata lain atau pilih Semua.</p>
        }
      </section>

      @if (results().length > limit()) {
        <div class="more">
          @if (limit() < 100) {
            <button class="btn big" (click)="limit.set(limit() + 20)">Show more</button>
          } @else {
            <button class="btn big">Sign in to show more</button>
          }
        </div>
      }
    </main>
  `,
})
export class SearchPage implements AfterViewInit {
  @ViewChild('box') box!: ElementRef<HTMLInputElement>;
  categories = CATEGORIES;
  query = signal('');
  category = signal('Semua');
  limit = signal(20);
  results = computed(() => {
    const q = this.query().toLowerCase().trim();
    return PROMPTS.filter(p =>
      (this.category() === 'Semua' || p.category === this.category()) &&
      `${p.title} ${p.text}`.toLowerCase().includes(q));
  });

  ngAfterViewInit() { this.box.nativeElement.focus(); }
  search(v: string) { this.query.set(v); this.limit.set(20); }
  pick(c: string) { this.category.set(c); this.limit.set(20); }
}
