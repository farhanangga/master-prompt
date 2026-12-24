import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { NavbarComponent } from './layout/navbar/navbar.component';
import { SidebarComponent } from './layout/sidebar/sidebar.component';
import { SigninModal } from './shared/components/signin-modal/signin-modal.component';
import { AuthGate } from './core/services/auth-gate.service';
import { Session } from './core/services/session.service';
import { FooterComponent } from './layout/footer/footer.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, NavbarComponent, FooterComponent, SidebarComponent, SigninModal],
  host: { '[class.shell]': 'session.loggedIn()' },
  template: `
    @if (session.loggedIn()) { <app-sidebar /> } @else { <app-navbar /> }
    <div class="content">
      <router-outlet />
      @if (!session.loggedIn()) { <app-footer /> }
    </div>
    @if (gate.open()) { <app-signin-modal /> }
  `,
})
export class AppComponent { 
  session = inject(Session);
  gate = inject(AuthGate);
}
