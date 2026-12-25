import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Session } from '../../core/services/session.service';
import { PageBar } from '../../shared/components/page-bar/page-bar.component';
import { Appear } from '../../shared/directives/appear.directive';

@Component({
  selector: 'app-about',
  standalone: true,
  imports: [RouterLink, Appear, PageBar],
  templateUrl: './about.page.html',
})
export class AboutPage {
  session = inject(Session);
}
