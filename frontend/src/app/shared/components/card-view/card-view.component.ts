import { AfterViewInit, Component, ElementRef, EventEmitter, Input, OnInit, Output, ViewChild, signal } from '@angular/core';
import { circleFit } from '../../../core/services/image';
import { CardView } from '../../../core/models/prompt.model';

// Layar penuh untuk mengatur gambar di kartu. Bukan route, supaya isian form tidak hilang.
@Component({
  selector: 'app-card-view',
  standalone: true,
  template: `
    <dialog #dlg class="view-page" aria-label="Card view" (close)="closed.emit()">
      <header>
        <button type="button" class="btn ghost" (click)="dlg.close()">Cancel</button>
        <b>{{ round ? 'Profile photo' : 'Card view' }}</b>
        <button type="button" class="btn" (click)="saved.emit(view()); dlg.close()">Done</button>
      </header>
      <div #box class="frame" tabindex="0" [class.full]="view().fit === 'contain'" [class.round]="round" aria-label="Drag to move the image, or use arrow keys"
        (pointerdown)="down($event)" (pointermove)="move($event)" (pointerup)="up($event)" (pointercancel)="up($event)"
        (wheel)="wheel($event)" (keydown)="key($event)">
        <img #img [src]="src" alt="" draggable="false" (load)="measure()" [style.object-fit]="view().fit" [style.object-position]="pos()"
          [style.transform-origin]="pos()" [style.transform]="'scale(' + scale() + ')'">
      </div>
      <p class="muted">{{ view().fit === 'cover' ? 'Drag to move. Pinch or scroll to zoom.' : 'The whole image is shown.' }}</p>
      <div class="modes">
        <button type="button" class="chip" [class.active]="view().fit === 'cover'" [attr.aria-pressed]="view().fit === 'cover'" (click)="set({ fit: 'cover' })">{{ round ? 'Fill circle' : 'Fill card' }}</button>
        <button type="button" class="chip" [class.active]="view().fit === 'contain'" [attr.aria-pressed]="view().fit === 'contain'" (click)="set({ fit: 'contain', zoom: 1, x: 50, y: 50 })">Show full image</button>
        <button type="button" class="chip" (click)="set({ fit: 'cover', zoom: 1, x: 50, y: 50 })">Reset</button>
      </div>
    </dialog>`,
})
export class CardViewEditor implements OnInit, AfterViewInit {
  @Input({ required: true }) src = '';
  @Input({ required: true }) value!: CardView;
  /** true: bingkai lingkaran 1:1 untuk foto profil */
  @Input() round = false;
  @Output() saved = new EventEmitter<CardView>();
  @Output() closed = new EventEmitter<void>();
  @ViewChild('dlg') dlg!: ElementRef<HTMLDialogElement>;
  @ViewChild('box') box!: ElementRef<HTMLElement>;
  @ViewChild('img') img!: ElementRef<HTMLImageElement>;
  view = signal<CardView>({ fit: 'cover', x: 50, y: 50 });
  private points = new Map<number, { x: number; y: number }>();

  private full = signal(1);
  measure() {
    const { naturalWidth: w, naturalHeight: h } = this.img.nativeElement;
    if (this.round && w && h) this.full.set(circleFit(w, h));
  }
  scale() { return this.view().fit === 'contain' ? this.full() : this.view().zoom || 1; }

  ngOnInit() { this.view.set({ ...this.value }); }
  ngAfterViewInit() { this.dlg.nativeElement.showModal(); }
  pos() { return this.view().x + '% ' + this.view().y + '%'; }
  set(patch: Partial<CardView>) { this.view.update(v => ({ ...v, ...patch })); }
  private zoom(z: number) { if (this.view().fit === 'cover') this.set({ zoom: Math.min(3, Math.max(1, z)) }); }

  // geser sejauh dx, dy piksel: dihitung dari bagian gambar yang berada di luar bingkai
  private pan(dx: number, dy: number) {
    const v = this.view(), { naturalWidth: w, naturalHeight: h } = this.img.nativeElement;
    const { clientWidth: W, clientHeight: H } = this.box.nativeElement;
    if (v.fit !== 'cover' || !w || !h) return;
    const k = Math.max(W / w, H / h) * (v.zoom || 1);
    const next = (now: number, d: number, over: number) => over > 1 ? Math.min(100, Math.max(0, now - d / over * 100)) : now;
    this.set({ x: next(v.x, dx, w * k - W), y: next(v.y, dy, h * k - H) });
  }
  down(e: PointerEvent) {
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    this.points.set(e.pointerId, { x: e.clientX, y: e.clientY });
  }
  move(e: PointerEvent) {
    const last = this.points.get(e.pointerId);
    if (!last) return;
    const now = { x: e.clientX, y: e.clientY };
    const other = [...this.points].find(([id]) => id !== e.pointerId)?.[1];
    this.points.set(e.pointerId, now);
    if (!other) { this.pan(now.x - last.x, now.y - last.y); return; }
    // dua jari: cubit untuk zoom
    const before = Math.hypot(last.x - other.x, last.y - other.y);
    if (before) this.zoom((this.view().zoom || 1) * Math.hypot(now.x - other.x, now.y - other.y) / before);
  }
  up(e: PointerEvent) { this.points.delete(e.pointerId); }
  wheel(e: WheelEvent) { e.preventDefault(); this.zoom((this.view().zoom || 1) - e.deltaY / 500); }
  key(e: KeyboardEvent) {
    const step: Record<string, [number, number]> = { ArrowLeft: [10, 0], ArrowRight: [-10, 0], ArrowUp: [0, 10], ArrowDown: [0, -10] };
    if (step[e.key]) { e.preventDefault(); this.pan(...step[e.key]); }
    else if (e.key === '+' || e.key === '=') this.zoom((this.view().zoom || 1) + .1);
    else if (e.key === '-') this.zoom((this.view().zoom || 1) - .1);
  }
}
