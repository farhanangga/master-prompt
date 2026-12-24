import { Injectable, signal } from '@angular/core';

// membuka modal "Sign in" dari mana saja
@Injectable({ providedIn: 'root' })
export class AuthGate { open = signal(false); }
