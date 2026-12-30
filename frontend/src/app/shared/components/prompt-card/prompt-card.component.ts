import { Component, Input, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Prompt } from '../../../core/data/prompt.data';
import { Session } from '../../../core/services/session.service';
import { AuthGate } from '../../../core/services/auth-gate.service';
import { PromptStore } from '../../../core/services/prompt-store.service';
import { Icon } from '../icon/icon.component';
import { PromptModal } from '../prompt-modal/prompt-modal.component';

@Component({
  selector: 'app-prompt-card',
  standalone: true,
  imports: [Icon, PromptModal, RouterLink],
  templateUrl: './prompt-card.component.html',
})
export class PromptCard {
  @Input({ required: true }) prompt!: Prompt;
  private router = inject(Router);
  broken = signal(false);
  ready = signal(false);
  open = signal(false);
  @Input() eager = false;
  session = inject(Session);
  store = inject(PromptStore);
  // di profil publik, tamu diminta sign in dulu
  @Input() gated = false;
  private gate = inject(AuthGate);
  view() {
    if (this.gated && !this.session.loggedIn()) { this.gate.open.set(true); return; }
    this.open.set(true);
  }
  act(kind: 'copy' | 'saved' | 'liked') {
    if (!this.session.loggedIn() && this.gated) { this.gate.open.set(true); return; }
    if (!this.session.loggedIn()) { this.router.navigateByUrl('/signin'); return; }
    if (kind === 'copy') navigator.clipboard?.writeText(this.prompt.text).then(() => { this.copied.set(true); setTimeout(() => this.copied.set(false), 1500); });
    else this.session.toggle(kind, this.prompt.id);
  }
  copied = signal(false);
}
