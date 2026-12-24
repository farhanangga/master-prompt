import { AfterViewInit, Component, ElementRef, EventEmitter, Input, OnDestroy, OnInit, Output, ViewChild, inject, signal } from '@angular/core';
import { Location } from '@angular/common';
import { postPath } from '../../../core/data/share';
import { Router, RouterLink } from '@angular/router';
import { Prompt } from '../../../core/data/prompt.data';
import { Session } from '../../../core/services/session.service';
import { Icon } from '../icon/icon.component';

import { PromptStore } from '../../../core/services/prompt-store.service';

@Component({
  selector: 'app-prompt-modal',
  standalone: true,
  imports: [Icon, RouterLink],
  templateUrl: './prompt-modal.component.html',
})
export class PromptModal implements OnInit, AfterViewInit, OnDestroy {
  private location = inject(Location);
  private back = '';
  // alamat browser mengikuti postingan yang sedang dibuka
  ngOnInit() {
    this.back = this.location.path();
    this.location.replaceState(postPath(this.prompt));
  }
  ngOnDestroy() {
    if (this.location.path() === postPath(this.prompt)) this.location.replaceState(this.back);
  }
  // kalau sudah berada di profil itu, cukup tutup modal
  leave() {
    const target = this.session.profileLink(this.prompt.author, this.prompt.mine)[1];
    if (this.back === '/' + target || (this.back === '/profile' && target === this.session.user().username)) this.dlg.nativeElement.close();
  }
  share() {
    const url = window.location.origin + this.location.prepareExternalUrl(postPath(this.prompt));
    if (navigator.share) { navigator.share({ title: this.prompt.title, url }).catch(() => {}); return; }
    navigator.clipboard?.writeText(url)
      .then(() => this.note.set('Link copied: ' + url))
      .catch(() => this.note.set(url));
  }
  @Input({ required: true }) prompt!: Prompt;
  @Output() closed = new EventEmitter<void>();
  @ViewChild('dlg') dlg!: ElementRef<HTMLDialogElement>;
  private router = inject(Router);
  broken = signal(false);
  note = signal('');
  fullDesc = signal(false);
  fullText = signal(false);
  // potong berdasarkan jumlah huruf dan baris
  cut(text: string, max: number) {
    const short = text.split('\n').slice(0, 6).join('\n').slice(0, max);
    return short === text ? text : short.trimEnd() + '…';
  }
  link(tool: string) {
    const q = encodeURIComponent(this.prompt.text);
    if (tool === 'Claude') return 'https://claude.ai/new?q=' + q;
    // Gemini tidak menerima prompt lewat URL, jadi disalin dulu
    if (tool === 'Gemini') return 'https://gemini.google.com/app';
    return 'https://chatgpt.com/?q=' + q;
  }
  ngAfterViewInit() { this.dlg.nativeElement.showModal(); }
  session = inject(Session);
  act(kind: 'copy' | 'saved' | 'liked' | 'other') {
    if (!this.session.loggedIn()) { this.router.navigateByUrl('/signin'); return; }
    if (kind === 'copy') navigator.clipboard?.writeText(this.prompt.text).then(() => this.note.set('Prompt copied.'));
    else if (kind === 'other') this.note.set('Comments will work once the backend is connected.');
    else this.session.toggle(kind, this.prompt.id);
  }
  private store = inject(PromptStore);
  confirming = signal(false);
  // klik pertama minta konfirmasi, klik kedua menghapus
  remove() {
    if (!this.confirming()) { this.confirming.set(true); return; }
    if (this.store.remove(this.prompt.id)) this.router.navigateByUrl('/profile');
  }
  forGemini() {
    navigator.clipboard?.writeText(this.prompt.text)
      .then(() => this.note.set('Prompt copied, paste it into Gemini.'))
      .catch(() => this.note.set('Automatic copy failed.'));
  }
}
