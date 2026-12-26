import { AfterViewInit, Component, ElementRef, ViewChild, inject } from '@angular/core';
import { Router } from '@angular/router';
import { AuthGate } from '../../../core/services/auth-gate.service';

@Component({
  selector: 'app-signin-modal',
  standalone: true,
  template: `
    <dialog #dlg class="modal gate" aria-labelledby="gate-title" (close)="gate.open.set(false)" (click)="$event.target === dlg ? dlg.close() : null">
      <div class="gate-body">
        <h2 id="gate-title">Sign in to continue</h2>
        <p>Sign in to open prompts and follow creators.</p>
        <button type="button" class="btn big" (click)="signin()">Sign in</button>
        <button type="button" class="btn ghost" (click)="dlg.close()">Not now</button>
      </div>
    </dialog>
  `,
})
export class SigninModal implements AfterViewInit {
  gate = inject(AuthGate);
  private router = inject(Router);
  @ViewChild('dlg') dlg!: ElementRef<HTMLDialogElement>;
  ngAfterViewInit() { this.dlg.nativeElement.showModal(); }
  signin() { this.gate.open.set(false); this.router.navigateByUrl('/signin'); }
}
