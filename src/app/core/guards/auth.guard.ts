import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Session } from '../services/session.service';

export const authGuard: CanActivateFn = () => inject(Session).loggedIn() || inject(Router).parseUrl('/signin');
export const guestGuard: CanActivateFn = () => !inject(Session).loggedIn() || inject(Router).parseUrl('/dashboard');
