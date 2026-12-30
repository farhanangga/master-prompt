import { Skeleton } from '../../shared/components/skeleton/skeleton.component';
import { Location, ViewportScroller } from '@angular/common';
import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { followKey, simList } from '../../core/data/people';
import { MY_FOLLOWERS, authorInfo, findAuthor } from '../../core/data/users';
import { all, api } from '../../core/services/api';
import { Prompt } from '../../core/models/prompt.model';
import { User } from '../../core/data/users';
import { AuthGate } from '../../core/services/auth-gate.service';
import { PromptStore } from '../../core/services/prompt-store.service';
import { DEMO_ID, Person, Session } from '../../core/services/session.service';
import { Avatar } from '../../shared/components/avatar/avatar.component';
import { Icon } from '../../shared/components/icon/icon.component';
import { PromptCard } from '../../shared/components/prompt-card/prompt-card.component';
import { FollowModal, FollowTab } from '../../shared/components/follow-modal/follow-modal.component';
import { Infinite } from '../../shared/directives/infinite.directive';

type Tab = 'posts' | 'saved' | 'liked';
type Remote = User & { showSaved: boolean; showLiked: boolean };
interface Loaded { profile: Remote; followers: string[]; following: string[]; saved: Prompt[]; liked: Prompt[]; }

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [Skeleton, FollowModal, Infinite, RouterLink, Avatar, Icon, PromptCard],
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
  private router = inject(Router);
  /** isi modal followers/following; null berarti tertutup */
  people = signal<FollowTab | null>(null);

  private username = computed(() => this.params()?.get('username')?.toLowerCase() ?? '');
  // /profile, atau /username milik sendiri saat sudah login
  own = computed(() => !this.username() || (this.session.loggedIn() && this.username() === this.session.user().username));
  // akun terdaftar yang sedang dilihat (sendiri atau orang lain)
  /** data profil dari server (tidak dipakai akun demo) */
  private remote = signal<Loaded | null>(null);
  loading = signal(true);
  store_ = inject(PromptStore).loading;
  private target = computed(() => !this.session.live() ? '' : this.username() || (this.session.loggedIn() ? this.session.user().username : ''));
  private job = 0;
  private async load(username: string) {
    const job = ++this.job;
    this.remote.set(null);
    this.loading.set(!!username);
    if (!username) return;
    const profile = await api<Remote>('/users/' + username);
    if (profile.error) { if (job === this.job) this.loading.set(false); return; }
    const mine = untracked(this.own);
    const list = (kind: string, shown: boolean) => !mine && shown ? all<Prompt>(`/posts?list=${kind}&author=${username}`) : Promise.resolve({ data: [] as Prompt[] });
    const [followers, following, saved, liked] = await Promise.all([
      all<Person>(`/users/${username}/followers`), all<Person>(`/users/${username}/following`),
      list('saved', profile.data.showSaved), list('liked', profile.data.showLiked),
    ]);
    if (job !== this.job) return;
    this.session.remember([profile.data, ...followers.data, ...following.data]);
    this.remote.set({ profile: profile.data, saved: saved.data, liked: liked.data,
      followers: followers.data.map(p => followKey(p.username)), following: following.data.map(p => followKey(p.username)) });
    this.loading.set(false);
  }
  private id = computed(() => this.own() ? this.session.account() : this.session.findByUsername(this.username())?.[0]);
  private author = computed(() => {
    if (this.session.live()) return this.remote() ? followKey(this.remote()!.profile.username) : undefined;
    const id = this.id();
    if (!id) return findAuthor(this.username());
    const name = id === DEMO_ID ? 'Raka' : this.session.accounts()[id].user.username;
    return name.charAt(0).toUpperCase() + name.slice(1);
  });

  // daftar followers dan following; angkanya di profil dihitung dari daftar yang sama
  network = computed<Record<FollowTab, string[]>>(() => {
    if (this.session.live()) {
      const r = this.remote();
      if (!r) return { followers: [], following: [] };
      if (this.own()) return { followers: r.followers, following: this.session.following() };
      if (!this.session.loggedIn()) return r;
      // jumlah follower langsung berubah saat tombol Follow ditekan
      const me = followKey(this.session.user().username);
      const others = r.followers.filter(k => k !== me);
      return { followers: this.session.following().includes(this.author()!) ? [me, ...others] : others, following: r.following };
    }
    const id = this.id();
    const key = this.author();
    if (!key) return { followers: [], following: [] };
    // akun terdaftar yang benar-benar mem-follow profil ini
    const real = Object.entries(this.session.accounts()).filter(([, a]) => a.following.includes(key))
      .map(([account, a]) => account === DEMO_ID ? 'Raka' : followKey(a.user.username));
    if (id) {
      const simulated = id === DEMO_ID ? simList(0, MY_FOLLOWERS, '') : [];
      return { followers: [...real, ...simulated], following: this.session.accounts()[id].following };
    }
    const info = authorInfo(key);
    return { followers: [...real, ...simList(info.seed, info.followers, info.username)], following: simList(info.seed + 11, info.following, info.username) };
  });
  user = computed(() => {
    if (this.session.live()) {
      const r = this.remote();
      const info = r && (this.own() ? this.session.user() : r.profile);
      return info && { ...info, followers: this.network().followers.length, following: this.network().following.length };
    }
    const id = this.id();
    const key = this.author();
    const info = id ? this.session.accounts()[id].user : key ? authorInfo(key) : null;
    return info && { ...info, followers: this.network().followers.length, following: this.network().following.length };
  });
  followed = computed(() => this.session.loggedIn() && this.session.following().includes(this.author() ?? ''));

  lists = computed(() => {
    if (this.session.live()) {
      const r = this.remote();
      const name = r?.profile.username;
      const open = this.store.all();
      return {
        posts: open.filter(p => p.author.toLowerCase() === name),
        saved: this.own() ? open.filter(p => this.session.saved().includes(p.id)) : r?.saved ?? [],
        liked: this.own() ? open.filter(p => this.session.liked().includes(p.id)) : r?.liked ?? [],
      };
    }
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
    const account = this.session.live() ? this.remote()?.profile : id ? this.session.accounts()[id] : undefined;
    const tabs: [Tab, string][] = [['posts', 'Posts']];
    if (this.own() || account?.showSaved) tabs.push(['saved', 'Saved']);
    if (this.own() || account?.showLiked) tabs.push(['liked', 'Liked']);
    return tabs;
  });
  total = computed(() => this.lists().posts.reduce((n, p) => n + this.store.likes(p), 0));

  constructor() {
    const scroller = inject(ViewportScroller);
    effect(() => {
      const target = this.target();
      untracked(() => this.load(target));
    });
    effect(() => {
      this.username();
      untracked(() => { this.people.set(null); this.tab.set('posts'); this.limit.set(12); scroller.scrollToPosition([0, 0]); });
    });
  }
  open(t: Tab) { this.tab.set(t); this.limit.set(12); }
  follow() {
    if (!this.session.loggedIn()) { this.gate.open.set(true); return; }
    this.session.follow(this.author()!);
  }
  showPeople(tab: FollowTab) {
    if (!this.session.loggedIn()) { this.router.navigateByUrl('/signin'); return; }
    this.people.set(tab);
  }
  share() {
    const url = window.location.origin + this.location.prepareExternalUrl('/' + this.user()!.username);
    if (navigator.share) { navigator.share({ title: this.user()!.name, url }).catch(() => {}); return; }
    navigator.clipboard?.writeText(url).then(() => { this.copied.set(true); setTimeout(() => this.copied.set(false), 1500); });
  }
}
