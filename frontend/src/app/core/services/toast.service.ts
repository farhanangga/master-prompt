import { Injectable, signal } from '@angular/core';

// pesan singkat setelah aksi, dengan opsi Undo
@Injectable({ providedIn: 'root' })
export class Toast {
  message = signal('');
  undo = signal<(() => void) | null>(null);
  private timer?: ReturnType<typeof setTimeout>;
  show(message: string, undo?: () => void) {
    clearTimeout(this.timer);
    this.message.set(message);
    this.undo.set(undo ?? null);
    this.timer = setTimeout(() => this.message.set(''), 5000);
  }
  revert() { this.undo()?.(); this.message.set(''); }
}
