import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PROMPTS } from '../../core/data/prompt.data';
import { Session } from '../../core/services/session.service';
import { Avatar } from '../../shared/components/avatar/avatar.component';
import { PromptCard } from '../../shared/components/prompt-card/prompt-card.component';

import { Infinite } from '../../shared/directives/infinite.directive';

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [Infinite, RouterLink, Avatar, PromptCard],
  templateUrl: './profile.page.html',
})
export class ProfilePage {
  session = inject(Session);
  tab = signal<'posts' | 'saved' | 'liked'>('posts');
  limit = signal(12);
  lists = computed(() => ({
    posts: PROMPTS.filter(p => p.author === 'Raka').reverse(),
    saved: PROMPTS.filter(p => this.session.saved().includes(p.id)),
    liked: PROMPTS.filter(p => this.session.liked().includes(p.id)),
  }));
  tabs = [['posts', 'Posts'], ['saved', 'Saved'], ['liked', 'Liked']] as const;
  total = computed(() => this.lists().posts.reduce((n, p) => n + p.likes, 0));
  open(t: 'posts' | 'saved' | 'liked') { this.tab.set(t); this.limit.set(12); }
}
