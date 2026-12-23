import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Appear } from '../../shared/directives/appear.directive';

@Component({
  selector: 'app-about',
  standalone: true,
  imports: [RouterLink, Appear],
  templateUrl: './about.page.html',
})
export class AboutPage {}
