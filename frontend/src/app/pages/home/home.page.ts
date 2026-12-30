import { Skeleton } from '../../shared/components/skeleton/skeleton.component';
import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { CATEGORIES } from '../../core/data/prompt.data';
import { PromptCard } from '../../shared/components/prompt-card/prompt-card.component';
import { Appear } from '../../shared/directives/appear.directive';
import { Icon } from '../../shared/components/icon/icon.component';
import { Typed } from '../../shared/components/typed/typed.component';

import { HomeInfo } from './home-info/home-info.component';
import { PromptStore } from '../../core/services/prompt-store.service';
@Component({
  selector: 'app-home',
  standalone: true,
  imports: [Skeleton, RouterLink, PromptCard, Appear, Icon, Typed, HomeInfo],
  templateUrl: './home.page.html',
})
export class HomePage {
  private store = inject(PromptStore);
  loading = this.store.loading;
  private router = inject(Router);
  categories = CATEGORIES.slice(1);
  total = computed(() => this.store.all().length);
  limit = signal(8);
  visible = computed(() => this.store.all().slice(0, this.limit()));
  go() { this.router.navigateByUrl('/search'); }
}
