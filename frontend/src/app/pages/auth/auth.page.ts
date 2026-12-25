import { Component, inject } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Session } from '../../core/services/session.service';
import { Typed } from '../../shared/components/typed/typed.component';

@Component({
  selector: 'app-auth',
  standalone: true,
  imports: [RouterLink, Typed],
  templateUrl: './auth.page.html',
})
export class AuthPage {
  signup = !!inject(ActivatedRoute).snapshot.data['signup'];
  nameBox?: HTMLInputElement;
  private session = inject(Session);
  private router = inject(Router);
  submit(email: string, name?: string) { this.session.login(email, name?.trim()); this.router.navigateByUrl('/dashboard'); }
}
