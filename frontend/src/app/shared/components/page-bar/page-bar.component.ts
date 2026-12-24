import { Location } from '@angular/common';
import { Component, Input, inject } from '@angular/core';
import { Router } from '@angular/router';
import { Icon } from '../icon/icon.component';

@Component({
  selector: 'app-page-bar',
  standalone: true,
  imports: [Icon],
  template: `
    <button type="button" class="back" aria-label="Back" (click)="goBack()"><app-icon name="chevron" /></button>
    <h1>{{ heading }}</h1>
  `,
})
export class PageBar {
  @Input({ required: true }) heading = '';
  @Input() fallback = '/';
  private location = inject(Location);
  private router = inject(Router);
  goBack() {
    // kalau halaman dibuka langsung dari URL, tidak ada riwayat di aplikasi
    if (history.state?.navigationId > 1) this.location.back();
    else this.router.navigateByUrl(this.fallback);
  }
}
