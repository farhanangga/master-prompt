import { AfterViewInit, Directive, ElementRef, OnDestroy, inject } from '@angular/core';

@Directive({ selector: '[appear]', standalone: true })
export class Appear implements AfterViewInit, OnDestroy {
  private el: HTMLElement = inject(ElementRef).nativeElement;
  private io?: IntersectionObserver;

  ngAfterViewInit() {
    // server (SSR) tidak punya IntersectionObserver
    if (typeof IntersectionObserver === 'undefined') return;
    this.el.classList.add('appear');
    this.io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      this.el.classList.add('in');
      this.io?.disconnect();
    });
    this.io.observe(this.el);
  }
  ngOnDestroy() { this.io?.disconnect(); }
}
