import { Component, Input, inject } from '@angular/core';
import { Session } from '../../../core/services/session.service';

@Component({
  selector: 'app-avatar',
  standalone: true,
  template: `@if (name) { @if (photo) { <img [src]="photo" alt=""> } @else { {{ name.charAt(0) }} } } @else if (s.user().photo) { <img [src]="s.user().photo" alt=""> } @else { {{ s.user().name.charAt(0) }} }`,
})
export class Avatar {
  // diisi untuk akun orang lain; kosong berarti akun sendiri
  @Input() name = '';
  // foto akun orang lain; kosong berarti tampilkan huruf awal
  @Input() photo = '';
  s = inject(Session);
}
