import { Component, inject } from '@angular/core';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { Location } from '@angular/common';
import { toSignal } from '@angular/core/rxjs-interop';
import { filter, map } from 'rxjs';
import { NavbarComponent } from './layout/navbar/navbar.component';
import { SidebarComponent } from './layout/sidebar/sidebar.component';
import { SigninModal } from './shared/components/signin-modal/signin-modal.component';
import { AuthGate } from './core/services/auth-gate.service';
import { Toast } from './core/services/toast.service';
import { Session } from './core/services/session.service';
import { Theme } from './core/services/theme.service';
import { FooterComponent } from './layout/footer/footer.component';

const BARE = /^\/(signup|forgot-password)/;

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, NavbarComponent, FooterComponent, SidebarComponent, SigninModal],
  host: { '[class.shell]': 'session.loggedIn()' },
  template: `
    @if (session.loggedIn()) { <app-sidebar /> } @else if (!bare()) { <app-navbar /> }
    <div class="content">
      <router-outlet />
      @if (!session.loggedIn() && !bare()) { <app-footer /> }
    </div>
    @if (gate.open()) { <app-signin-modal /> }
    @if (toast.message(); as m) {
      <div class="toast" role="status"><span>{{ m }}</span>@if (toast.undo()) { <button type="button" (click)="toast.revert()">Undo</button> }</div>
    }
  `,
})
export class AppComponent { 
  session = inject(Session);
  toast = inject(Toast);
  gate = inject(AuthGate);
  private router = inject(Router);
  private location = inject(Location);
  /** halaman tanpa navbar dan footer */
  bare = toSignal(this.router.events.pipe(filter(e => e instanceof NavigationEnd), map(e => BARE.test(e.urlAfterRedirects))),
    { initialValue: BARE.test(this.location.path()) });
  // diaktifkan sejak awal agar tema terpasang di semua halaman
  private theme = inject(Theme);
}
