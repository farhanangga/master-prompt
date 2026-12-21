import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Typed } from '../../shared/components/typed/typed.component';

@Component({
  selector: 'app-auth',
  standalone: true,
  imports: [RouterLink, Typed],
  templateUrl: './auth.page.html',
})
export class AuthPage {
  signup = !!inject(ActivatedRoute).snapshot.data['signup'];
  sent = signal(false);
}
