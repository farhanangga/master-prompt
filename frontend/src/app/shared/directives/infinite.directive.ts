import { AfterViewInit, Directive, ElementRef, EventEmitter, Input, OnChanges, OnDestroy, Output, inject } from '@angular/core';

@Directive({ selector: '[infinite]', standalone: true })
export class Infinite implements AfterViewInit, OnChanges, OnDestroy {
  /** Jumlah item yang tampil; saat berubah, posisi sentinel dicek ulang. */
  @Input() infinite = 0;
  @Output() reached = new EventEmitter<void>();
  private el: HTMLElement = inject(ElementRef).nativeElement;
  private io?: IntersectionObserver;
  ngAfterViewInit() { this.watch(); }
  ngOnChanges() { if (this.io) this.watch(); }
  private watch() {
    this.io?.disconnect();
    if (typeof IntersectionObserver === 'undefined') return;
    this.io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      this.io?.disconnect();
      this.reached.emit();
    }, { rootMargin: '400px' });
    this.io.observe(this.el);
  }
  ngOnDestroy() { this.io?.disconnect(); }
}
