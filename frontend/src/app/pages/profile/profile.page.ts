import { Location, ViewportScroller } from '@angular/common';
import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { PROMPTS } from '../../core/data/prompt.data';
import { MY_FOLLOWERS, authorInfo, findAuthor } from '../../core/data/users';
import { AuthGate } from '../../core/services/auth-gate.service';
import { PromptStore } from '../../core/services/prompt-store.service';
import { Session } from '../../core/services/session.service';
import { Avatar } from '../../shared/components/avatar/avatar.component';
import { Icon } from '../../shared/components/icon/icon.component';
import { PromptCard } from '../../shared/components/prompt-card/prompt-card.component';
import { Infinite } from '../../shared/directives/infinite.directive';

type Tab = 'posts' | 'saved' | 'liked';

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [Infinite, RouterLink, Avatar, Icon, PromptCard],
  templateUrl: './profile.page.html',
})
export class ProfilePage {
  private store = inject(PromptStore);
  session = inject(Session);
  private gate = inject(AuthGate);
  private location = inject(Location);
  private params = toSignal(inject(ActivatedRoute).paramMap);
  tab = signal<Tab>('posts');
  limit = signal(12);
  copied = signal(false);

  private username = computed(() => this.params()?.get('username')?.toLowerCase() ?? '');
  // /profile, atau /username milik sendiri saat sudah login
  own = computed(() => !this.username() || (this.session.loggedIn() && this.username() === this.session.user().username));
  // akun sendiri dilihat tamu, atau akun orang lain
  private mine = computed(() => this.own() || this.username() === this.session.user().username);
  private author = computed(() => findAuthor(this.username()));

  user = computed(() => {
    if (this.mine()) return { ...this.session.user(), followers: MY_FOLLOWERS, following: this.session.following().length };
    const name = this.author();
    if (!name) return null;
    const info = authorInfo(name);
    return { ...info, followers: info.followers + (this.followed() ? 1 : 0) };
  });
  followed = computed(() => this.session.loggedIn() && this.session.following().includes(this.author() ?? ''));

  lists = computed(() => ({
    posts: this.mine()
      ? [...this.store.all().filter(p => p.mine), ...PROMPTS.filter(p => p.author === 'Raka').reverse()]
      : PROMPTS.filter(p => p.author === this.author()).reverse(),
    saved: this.store.all().filter(p => this.session.saved().includes(p.id)),
    liked: this.store.all().filter(p => this.session.liked().includes(p.id)),
  }));
  // Saved dan Liked hanya untuk pemilik akun
  tabs = computed(() => this.own() ? [['posts', 'Posts'], ['saved', 'Saved'], ['liked', 'Liked']] as const : [['posts', 'Posts']] as const);
  total = computed(() => this.lists().posts.reduce((n, p) => n + p.likes, 0));

  constructor() {
    const scroller = inject(ViewportScroller);
    effect(() => {
      this.username();
      untracked(() => { this.tab.set('posts'); this.limit.set(12); scroller.scrollToPosition([0, 0]); });
    });
  }
  open(t: Tab) { this.tab.set(t); this.limit.set(12); }
  follow() {
    if (!this.session.loggedIn()) { this.gate.open.set(true); return; }
    this.session.follow(this.author()!);
  }
  share() {
    const url = window.location.origin + this.location.prepareExternalUrl('/' + this.user()!.username);
    if (navigator.share) { navigator.share({ title: this.user()!.name, url }).catch(() => {}); return; }
    navigator.clipboard?.writeText(url).then(() => { this.copied.set(true); setTimeout(() => this.copied.set(false), 1500); });
  }
}
