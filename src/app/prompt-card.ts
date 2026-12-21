import { Component, Input, signal } from '@angular/core';
import { Prompt } from './data';

@Component({
  selector: 'app-prompt-card',
  standalone: true,
  template: `
    <div class="thumb">
      @if (!broken()) {
        <img [src]="prompt.image" alt="" loading="lazy" (error)="broken.set(true)">
      }
      <button class="copy" (click)="copy()" [attr.aria-label]="'Salin prompt ' + prompt.title"></button>
      <div class="overlay">
        <span aria-live="polite">{{ note() || prompt.title }}</span>
        <button aria-label="Komentar">
          <svg viewBox="0 0 24 24"><path d="M21 12a8 8 0 0 1-12 7l-5 1 1.500-4.500A8 8 0 1 1 21 12z"/></svg>
        </button>
        <button aria-label="Simpan" [class.on]="saved()" [attr.aria-pressed]="saved()" (click)="saved.set(!saved())">
          <svg viewBox="0 0 24 24"><path d="M6 3h12v18l-6-4-6 4z"/></svg>
        </button>
        <button aria-label="Suka" [class.on]="liked()" [attr.aria-pressed]="liked()" (click)="liked.set(!liked())">
          <svg viewBox="0 0 24 24"><path d="M12 20S3 14.500 3 8.500A4.500 4.500 0 0 1 12 6a4.500 4.500 0 0 1 9 2.500C21 14.500 12 20 12 20z"/></svg>
        </button>
      </div>
    </div>
    <div class="meta">
      <i>{{ prompt.author[0] }}</i><b>{{ prompt.author }}</b>
      <span>
        <svg viewBox="0 0 24 24"><path d="M12 20S3 14.500 3 8.500A4.500 4.500 0 0 1 12 6a4.500 4.500 0 0 1 9 2.500C21 14.500 12 20 12 20z"/></svg>
        {{ prompt.likes + (liked() ? 1 : 0) }}
      </span>
      <span>
        <svg viewBox="0 0 24 24"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>
        {{ prompt.views }}
      </span>
    </div>
  `,
})
export class PromptCard {
  @Input({ required: true }) prompt!: Prompt;
  broken = signal(false);
  liked = signal(false);
  saved = signal(false);
  note = signal('');

  async copy() {
    try {
      await navigator.clipboard.writeText(this.prompt.text);
      this.note.set('Prompt tersalin');
    } catch {
      this.note.set('Gagal menyalin');
    }
    setTimeout(() => this.note.set(''), 1500);
  }
}
