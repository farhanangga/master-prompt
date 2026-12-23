import { Component, ElementRef, ViewChild, computed, inject, signal } from '@angular/core';
import { AUTHORS, CATEGORIES, PROMPTS } from '../../core/data/prompt.data';
import { Session } from '../../core/services/session.service';
import { PromptCard } from '../../shared/components/prompt-card/prompt-card.component';
import { Dropdown } from '../../shared/components/dropdown/dropdown.component';
import { Icon } from '../../shared/components/icon/icon.component';
import { Appear } from '../../shared/directives/appear.directive';

import { Infinite } from '../../shared/directives/infinite.directive';

import { NgTemplateOutlet } from '@angular/common';

import { PromptStore } from '../../core/services/prompt-store.service';

import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [RouterLink, NgTemplateOutlet, Infinite, PromptCard, Appear, Icon, Dropdown],
  templateUrl: './dashboard.page.html',
})
export class DashboardPage {
  @ViewChild('list') list!: ElementRef<HTMLElement>;
  // hasil baru ditampilkan dari atas
  searchTop(q: string) {
    this.set('q', q);
    const el = this.list.nativeElement;
    if (el.getBoundingClientRect().top < 0) el.scrollIntoView();
  }
  private store = inject(PromptStore);
  session = inject(Session);
  categories = CATEGORIES;
  selects = [
    { key: 'tool', label: 'AI tool', options: [{ value: '', label: 'All tools' }, { value: 'ChatGPT', label: 'ChatGPT' }, { value: 'Claude', label: 'Claude' }, { value: 'Gemini', label: 'Gemini' }] },
    { key: 'language', label: 'Language', options: [{ value: '', label: 'All languages' }, { value: 'English', label: 'English' }, { value: 'Indonesian', label: 'Indonesian' }] },
    { key: 'period', label: 'Added', options: [{ value: '', label: 'Any time' }, { value: '7', label: 'Last 7 days' }, { value: '30', label: 'Last 30 days' }, { value: '90', label: 'Last 90 days' }] },
    { key: 'likes', label: 'Likes', options: [{ value: '', label: 'Any number' }, { value: '50', label: '50 or more' }, { value: '100', label: '100 or more' }, { value: '150', label: '150 or more' }] },
    { key: 'show', label: 'Show', options: [{ value: '', label: 'All prompts' }, { value: 'saved', label: 'Saved by me' }, { value: 'liked', label: 'Liked by me' }] },
  ];
  private empty = { q: '', category: 'All', tool: '', language: '', period: '', likes: '', show: '', author: '' };
  f = signal(this.empty);
  order = signal('new');
  limit = signal(20);
  panel = signal(false);
  active = computed(() => Object.entries(this.f()).filter(([k, v]) => v !== this.empty[k as keyof typeof this.empty]).length);
  results = computed(() => {
    const f = this.f(), q = f.q.toLowerCase().trim();
    const mine = f.show === 'saved' ? this.session.saved() : f.show === 'liked' ? this.session.liked() : null;
    return this.store.all().filter(p =>
      `${p.title} ${p.description ?? ''} ${p.text} ${p.author}`.toLowerCase().includes(q) &&
      (f.category === 'All' || p.category === f.category) &&
      (!f.author || p.author === f.author) &&
      (!f.tool || p.tool === f.tool) && (!f.language || p.language === f.language) &&
      (!f.period || p.days <= +f.period) && p.likes >= +f.likes && (!mine || mine.includes(p.id)))
      .sort((a, b) => this.order() === 'likes' ? b.likes - a.likes
        : this.order() === 'views' ? parseFloat(b.views) - parseFloat(a.views) : b.id - a.id);
  });
  people = AUTHORS.slice(1).map(name => {
    const own = PROMPTS.filter(p => p.author === name);
    return { name, count: own.length, likes: own.reduce((n, p) => n + p.likes, 0) };
  }).sort((a, b) => b.likes - a.likes).slice(0, 5);
  pick = [...PROMPTS].filter(p => p.author !== 'Raka').sort((a, b) => b.likes - a.likes)[0];
  set(key: string, value: string) { this.f.update(f => ({ ...f, [key]: value })); this.limit.set(20); }
  value(key: string) { return this.f()[key as keyof typeof this.empty]; }
  reset() { this.f.set(this.empty); this.limit.set(20); }
}
