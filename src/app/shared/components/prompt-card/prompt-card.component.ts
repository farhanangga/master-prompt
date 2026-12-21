import { Component, Input, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Prompt } from '../../../core/data/prompt.data';
import { Icon } from '../icon/icon.component';
import { PromptModal } from '../prompt-modal/prompt-modal.component';

@Component({
  selector: 'app-prompt-card',
  standalone: true,
  imports: [Icon, PromptModal],
  templateUrl: './prompt-card.component.html',
})
export class PromptCard {
  @Input({ required: true }) prompt!: Prompt;
  private router = inject(Router);
  broken = signal(false);
  open = signal(false);
  login() { this.router.navigateByUrl('/signin'); }
}
