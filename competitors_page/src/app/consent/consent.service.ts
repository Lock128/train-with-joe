import { Injectable, PLATFORM_ID, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { browserStorage, readConsent, writeConsent } from './consent-state';
import type { ConsentState } from './consent-state';

/**
 * Cookie and telemetry consent. State is 'unset' until the visitor chooses, and always 'unset'
 * on the server so prerendered HTML never depends on a visitor's choice.
 */
@Injectable({ providedIn: 'root' })
export class ConsentService {
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly state = signal<ConsentState>(this.isBrowser ? readConsent(browserStorage()) : 'unset');
  private readonly settingsOpen = signal(false);
  private readonly listeners: ((state: ConsentState) => void)[] = [];

  readonly consent = this.state.asReadonly();
  /** True when the visitor reopened the banner from the "Cookie settings" link. */
  readonly settingsRequested = this.settingsOpen.asReadonly();

  /** Registers a listener for consent changes. It is called right away with the current state. */
  subscribe(listener: (state: ConsentState) => void): void {
    this.listeners.push(listener);
    listener(this.state());
  }

  grant(): void {
    this.set('granted');
  }

  deny(): void {
    const wasGranted = this.state() === 'granted';
    this.set('denied');
    // Google Analytics cannot be unloaded once started. Reloading starts a fresh page without it.
    if (wasGranted && this.isBrowser) window.location.reload();
  }

  openSettings(): void {
    this.settingsOpen.set(true);
  }

  private set(state: 'granted' | 'denied'): void {
    writeConsent(browserStorage(), state);
    this.state.set(state);
    this.settingsOpen.set(false);
    for (const listener of this.listeners) listener(state);
  }
}
