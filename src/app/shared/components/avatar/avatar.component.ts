import { Component, inject } from '@angular/core';
import { Session } from '../../../core/services/session.service';

@Component({
  selector: 'app-avatar',
  standalone: true,
  template: `@if (s.user().photo) { <img [src]="s.user().photo" alt=""> } @else { {{ s.user().name.charAt(0) }} }`,
})
export class Avatar { s = inject(Session); }
