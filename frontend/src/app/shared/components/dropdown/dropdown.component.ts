import { Component, ElementRef, EventEmitter, HostListener, Input, Output, inject, signal } from '@angular/core';

@Component({
  selector: 'app-dropdown',
  standalone: true,
  templateUrl: './dropdown.component.html',
})
export class Dropdown {
  @Input() value = 'new';
  @Output() picked = new EventEmitter<string>();
  @Input() name = 'Sort by';
  @Input() options = [
    { value: 'new', label: 'Newest' },
    { value: 'likes', label: 'Most popular' },
    { value: 'views', label: 'Most viewed' },
  ];
  open = signal(false);
  private el: HTMLElement = inject(ElementRef).nativeElement;

  label() { return this.options.find(o => o.value === this.value)?.label ?? this.options[0].label; }
  choose(v: string) { this.picked.emit(v); this.open.set(false); }
  @HostListener('document:click', ['$event.target'])
  outside(t: EventTarget | null) { if (!this.el.contains(t as Node | null)) this.open.set(false); }
  @HostListener('keydown.escape')
  close() { this.open.set(false); }
}
