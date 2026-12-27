import { Location, ViewportScroller } from '@angular/common';
import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { MY_FOLLOWERS, authorInfo, findAuthor } from '../../core/data/users';
import { AuthGate } from '../../core/services/auth-gate.service';
import { PromptStore } from '../../core/services/prompt-store.service';
import { DEMO_ID, Session } from '../../core/services/session.service';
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
  // akun terdaftar yang sedang dilihat (sendiri atau orang lain)
  private id = computed(() => this.own() ? this.session.account() : this.session.findByUsername(this.username())?.[0]);
  private author = computed(() => {
    const id = this.id();
    if (!id) return findAuthor(this.username());
    const name = id === DEMO_ID ? 'Raka' : this.session.accounts()[id].user.username;
    return name.charAt(0).toUpperCase() + name.slice(1);
  });

  user = computed(() => {
    const id = this.id();
    if (id) {
      const a = this.session.accounts()[id];
      const followers = Object.values(this.session.accounts()).filter(x => x.following.includes(this.author()!)).length;
      return { ...a.user, followers: followers + (id === DEMO_ID ? MY_FOLLOWERS : 0), following: a.following.length };
    }
    const name = this.author();
    if (!name) return null;
    const info = authorInfo(name);
    return { ...info, followers: info.followers + (this.followed() ? 1 : 0) };
  });
  followed = computed(() => this.session.loggedIn() && this.session.following().includes(this.author() ?? ''));

  lists = computed(() => {
    const id = this.id();
    const account = id ? this.session.accounts()[id] : undefined;
    const posts = this.store.all().filter(p => id ? this.store.ownerOf(p) === id : p.author === this.author());
    return {
      // postingan buatan sendiri (terbaru dulu), lalu data contoh
      posts: [...posts.filter(p => p.created), ...posts.filter(p => !p.created).reverse()],
      saved: this.store.all().filter(p => account?.saved.includes(p.id)),
      liked: this.store.all().filter(p => account?.liked.includes(p.id)),
    };
  });
  // Posts selalu tampil; Saved dan Liked untuk orang lain hanya kalau pemiliknya mengizinkan
  tabs = computed(() => {
    const id = this.id();
    const account = id ? this.session.accounts()[id] : undefined;
    const tabs: [Tab, string][] = [['posts', 'Posts']];
    if (this.own() || account?.showSaved) tabs.push(['saved', 'Saved']);
    if (this.own() || account?.showLiked) tabs.push(['liked', 'Liked']);
    return tabs;
  });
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
