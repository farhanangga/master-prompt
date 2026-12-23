import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { CATEGORIES, PROMPTS } from '../../core/data/prompt.data';
import { PromptCard } from '../../shared/components/prompt-card/prompt-card.component';
import { Appear } from '../../shared/directives/appear.directive';
import { Icon } from '../../shared/components/icon/icon.component';
import { Typed } from '../../shared/components/typed/typed.component';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [RouterLink, PromptCard, Appear, Icon, Typed],
  templateUrl: './home.page.html',
})
export class HomePage {
  private router = inject(Router);
  categories = CATEGORIES.slice(1);
  total = PROMPTS.length;
  limit = signal(20);
  visible = computed(() => PROMPTS.slice(0, this.limit()));
  go() { this.router.navigateByUrl('/search'); }
}
