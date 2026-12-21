import { Component, OnDestroy, signal } from '@angular/core';

const LINES = ['Find your best prompt', 'Make and Save your own prompt', 'Share your prompt to others'];

@Component({
  selector: 'app-typed',
  standalone: true,
  template: `<span aria-hidden="true">{{ text() }}<em></em></span>`,
})
export class Typed implements OnDestroy {
  text = signal(LINES[0]);
  private line = 0;
  private deleting = true;
  // animasi hanya jalan di browser, bukan saat SSR
  private timer = typeof window === 'undefined' ? undefined : setTimeout(() => this.tick(), 1800);

  tick() {
    const full = LINES[this.line];
    const next = full.slice(0, this.text().length + (this.deleting ? -1 : 1));
    this.text.set(next);
    let wait = this.deleting ? 35 : 75;
    if (!this.deleting && next === full) { this.deleting = true; wait = 1800; }
    else if (this.deleting && !next) { this.deleting = false; this.line = (this.line + 1) % LINES.length; wait = 300; }
    this.timer = setTimeout(() => this.tick(), wait);
  }
  ngOnDestroy() { clearTimeout(this.timer); }
}
