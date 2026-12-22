import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { NavbarComponent } from './layout/navbar/navbar.component';
import { SidebarComponent } from './layout/sidebar/sidebar.component';
import { Session } from './core/services/session.service';
import { FooterComponent } from './layout/footer/footer.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, NavbarComponent, FooterComponent, SidebarComponent],
  host: { '[class.shell]': 'session.loggedIn()' },
  template: `
    @if (session.loggedIn()) { <app-sidebar /> } @else { <app-navbar /> }
    <div class="content">
      <router-outlet />
      @if (!session.loggedIn()) { <app-footer /> }
    </div>
  `,
})
export class AppComponent { session = inject(Session); }
