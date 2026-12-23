import { AfterViewInit, Component, ElementRef, Input, ViewChild, inject } from '@angular/core';
import { Router } from '@angular/router';
import { Icon } from '../icon/icon.component';

// Pencarian baru dijalankan saat tombol atau Enter ditekan
@Component({
  selector: 'app-search-bar',
  standalone: true,
  imports: [Icon],
  template: `
    <form class="search" role="search" (submit)="$event.preventDefault(); go()">
      <input #box type="search" enterkeyhint="search" [value]="value" [placeholder]="placeholder" aria-label="Search prompts and accounts">
      <button type="submit" class="btn go" aria-label="Search"><app-icon name="search" /></button>
    </form>
  `,
})
export class SearchBar implements AfterViewInit {
  @Input() value = '';
  @Input() placeholder = 'Search prompts or accounts';
  @Input() autofocus = false;
  @ViewChild('box') box!: ElementRef<HTMLInputElement>;
  private router = inject(Router);

  ngAfterViewInit() { if (this.autofocus) this.box.nativeElement.focus(); }
  go() {
    const q = this.box.nativeElement.value.trim();
    if (!q) { this.box.nativeElement.focus(); return; }
    this.router.navigate(['/results'], { queryParams: { q } });
  }
}
