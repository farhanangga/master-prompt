import { Skeleton } from '../../shared/components/skeleton/skeleton.component';
import { Component, computed, inject, signal } from '@angular/core';
import { CATEGORIES } from '../../core/data/prompt.data';
import { Session } from '../../core/services/session.service';
import { PromptCard } from '../../shared/components/prompt-card/prompt-card.component';
import { Dropdown } from '../../shared/components/dropdown/dropdown.component';
import { SearchBar } from '../../shared/components/search-bar/search-bar.component';
import { Icon } from '../../shared/components/icon/icon.component';
import { Appear } from '../../shared/directives/appear.directive';

import { Infinite } from '../../shared/directives/infinite.directive';

import { NgTemplateOutlet } from '@angular/common';

import { PromptStore } from '../../core/services/prompt-store.service';

import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [Skeleton, RouterLink, NgTemplateOutlet, Infinite, PromptCard, Appear, Icon, Dropdown, SearchBar],
  templateUrl: './dashboard.page.html',
})
export class DashboardPage {
  private store = inject(PromptStore);
  loading = this.store.loading;
  session = inject(Session);
  categories = [...CATEGORIES, 'Other'];
  selects = [
    { key: 'tool', label: 'AI tool', options: [{ value: '', label: 'All tools' }, { value: 'ChatGPT', label: 'ChatGPT' }, { value: 'Claude', label: 'Claude' }, { value: 'Gemini', label: 'Gemini' }] },
    { key: 'language', label: 'Language', options: [{ value: '', label: 'All languages' }, { value: 'English', label: 'English' }, { value: 'Indonesian', label: 'Indonesian' }] },
    { key: 'period', label: 'Added', options: [{ value: '', label: 'Any time' }, { value: '7', label: 'Last 7 days' }, { value: '30', label: 'Last 30 days' }, { value: '90', label: 'Last 90 days' }] },
    { key: 'likes', label: 'Likes', options: [{ value: '', label: 'Any number' }, { value: '50', label: '50 or more' }, { value: '100', label: '100 or more' }, { value: '150', label: '150 or more' }] },
    { key: 'show', label: 'Show', options: [{ value: '', label: 'All prompts' }, { value: 'saved', label: 'Saved by me' }, { value: 'liked', label: 'Liked by me' }] },
  ];
  private empty = { category: 'All', tool: '', language: '', period: '', likes: '', show: '' };
  f = signal(this.empty);
  limit = signal(20);
  panel = signal(false);
  active = computed(() => Object.entries(this.f()).filter(([k, v]) => v !== this.empty[k as keyof typeof this.empty]).length);
  results = computed(() => {
    const f = this.f();
    const mine = f.show === 'saved' ? this.session.saved() : f.show === 'liked' ? this.session.liked() : null;
    return this.store.all().filter(p =>
      (f.category === 'All' || p.category === f.category) &&
      (!f.tool || p.tools.includes(f.tool)) && (!f.language || p.language === f.language) &&
      (!f.period || p.days <= +f.period) && this.store.likes(p) >= +f.likes && (!mine || mine.includes(p.id)))
      .sort((a, b) => b.id - a.id);
  });
  // penulis lain, diurutkan dari jumlah like
  people = computed(() => {
    const map = new Map<string, { name: string; count: number; likes: number }>();
    for (const p of this.store.all()) {
      if (this.store.isMine(p)) continue;
      const a = map.get(p.author) ?? { name: p.author, count: 0, likes: 0 };
      a.count++; a.likes += this.store.likes(p);
      map.set(p.author, a);
    }
    return [...map.values()].sort((a, b) => b.likes - a.likes).slice(0, 5);
  });
  pick = computed(() => this.store.all().filter(p => !this.store.isMine(p)).sort((a, b) => b.likes - a.likes)[0]);
  set(key: string, value: string) { this.f.update(f => ({ ...f, [key]: value })); this.limit.set(20); }
  value(key: string) { return this.f()[key as keyof typeof this.empty]; }
  reset() { this.f.set(this.empty); this.limit.set(20); }
}
