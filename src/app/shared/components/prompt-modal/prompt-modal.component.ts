import { AfterViewInit, Component, ElementRef, EventEmitter, Input, Output, ViewChild, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Prompt } from '../../../core/data/prompt.data';
import { Session } from '../../../core/services/session.service';
import { Icon } from '../icon/icon.component';

@Component({
  selector: 'app-prompt-modal',
  standalone: true,
  imports: [Icon],
  templateUrl: './prompt-modal.component.html',
})
export class PromptModal implements AfterViewInit {
  @Input({ required: true }) prompt!: Prompt;
  @Output() closed = new EventEmitter<void>();
  @ViewChild('dlg') dlg!: ElementRef<HTMLDialogElement>;
  private router = inject(Router);
  broken = signal(false);
  note = signal('');
  get encoded() { return encodeURIComponent(this.prompt.text); }
  ngAfterViewInit() { this.dlg.nativeElement.showModal(); }
  session = inject(Session);
  act(kind: 'copy' | 'saved' | 'liked' | 'other') {
    if (!this.session.loggedIn()) { this.router.navigateByUrl('/signin'); return; }
    if (kind === 'copy') navigator.clipboard?.writeText(this.prompt.text).then(() => this.note.set('Prompt copied.'));
    else if (kind === 'other') this.note.set('Sharing and comments will work once the backend is connected.');
    else this.session.toggle(kind, this.prompt.id);
  }
  forGemini() {
    navigator.clipboard?.writeText(this.prompt.text)
      .then(() => this.note.set('Prompt copied, paste it into Gemini.'))
      .catch(() => this.note.set('Automatic copy failed.'));
  }
}
