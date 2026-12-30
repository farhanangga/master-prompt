import { CUSTOM_ELEMENTS_SCHEMA, Component, Input } from '@angular/core';

// Kerangka loading. Memakai class layout asli supaya ukuran dan posisinya sama di desktop dan mobile.
@Component({
  selector: 'app-skeleton',
  standalone: true,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  host: { 'aria-hidden': 'true' },
  template: `
    @for (i of items(); track i) {
      @if (kind === 'people') {
        <li><span class="person"><i class="sk"></i><span><em class="sk" style="width:90px"></em><em class="sk" style="width:130px"></em></span></span><em class="sk sk-btn"></em></li>
      } @else {
        <div class="sk-card">
          <h3 class="card-title"><em class="sk" style="width:70%"></em></h3>
          <div class="thumb sk"></div>
          <div class="meta"><em class="sk sk-dot"></em><b><em class="sk" style="width:64px"></em></b><em class="sk" style="width:30px"></em><em class="sk" style="width:36px"></em></div>
          <div class="card-info"><p><em class="sk" style="width:100%"></em><em class="sk" style="width:60%"></em></p></div>
        </div>
      }
    }
  `,
})
export class Skeleton {
  @Input() kind: 'cards' | 'people' = 'cards';
  @Input() count = 8;
  items() { return Array.from({ length: this.count }, (_, i) => i); }
}
