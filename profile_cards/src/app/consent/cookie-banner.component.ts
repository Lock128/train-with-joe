import { Component, ElementRef, afterNextRender, computed, effect, inject, signal } from '@angular/core';
import { ConsentService } from './consent.service';

/**
 * Consent banner (English only). Rendered only in the browser after hydration, so prerendered HTML never
 * contains it. Shown while consent is 'unset' or after "Cookie settings" is clicked.
 */
@Component({
  selector: 'app-cookie-banner',
  standalone: true,
  template: `
    @if (visible()) {
      <section class="cookie-banner" role="region" aria-labelledby="cookie-banner-title" tabindex="-1">
        <h2 id="cookie-banner-title" class="cookie-title">Cookies and telemetry</h2>
        <p class="cookie-text">
          We only start Dash0 performance and usage telemetry if you accept. Without your consent it is not loaded and
          nothing is stored.
          <a href="https://trainwithjoe.com/privacy" rel="noopener">Privacy Policy</a>
        </p>
        <div class="cookie-actions">
          <button type="button" class="cookie-btn" (click)="consent.deny()">Reject</button>
          <button type="button" class="cookie-btn" (click)="consent.grant()">Accept</button>
        </div>
      </section>
    }
  `,
  styles: [
    `
      .cookie-banner {
        position: fixed;
        left: 16px;
        right: 16px;
        bottom: 16px;
        z-index: 1000;
        max-width: 640px;
        margin: 0 auto;
        padding: 20px 24px;
        background: #ffffff;
        color: #2d3436;
        border: 1px solid rgba(43, 108, 176, 0.25);
        border-radius: 14px;
        box-shadow: 0 8px 30px rgba(0, 0, 0, 0.15);
      }
      .cookie-banner:focus {
        outline: 3px solid #2b6cb0;
        outline-offset: 2px;
      }
      .cookie-title {
        font-size: 18px;
        font-weight: 800;
        margin: 0 0 8px;
      }
      .cookie-text {
        font-size: 15px;
        line-height: 1.5;
        margin: 0 0 16px;
      }
      .cookie-text a {
        color: #2b6cb0;
        font-weight: 700;
      }
      .cookie-actions {
        display: flex;
        flex-wrap: wrap;
        gap: 12px;
      }
      .cookie-btn {
        flex: 1 1 140px;
        padding: 12px 20px;
        font-size: 16px;
        font-weight: 700;
        font-family: inherit;
        color: #ffffff;
        background: #2b6cb0;
        border: 2px solid #2b6cb0;
        border-radius: 10px;
        cursor: pointer;
      }
      .cookie-btn:hover {
        background: #1f5590;
      }
      .cookie-btn:focus-visible {
        outline: 3px solid #ff9800;
        outline-offset: 2px;
      }
    `,
  ],
})
export class CookieBannerComponent {
  protected readonly consent = inject(ConsentService);
  private readonly host = inject(ElementRef<HTMLElement>);
  private readonly hydrated = signal(false);

  protected readonly visible = computed(
    () => this.hydrated() && (this.consent.consent() === 'unset' || this.consent.settingsRequested()),
  );

  constructor() {
    // afterNextRender never runs on the server, so the banner stays out of prerendered HTML.
    afterNextRender(() => this.hydrated.set(true));
    effect(() => {
      if (this.consent.settingsRequested() && this.visible()) {
        // Move focus to the reopened banner so keyboard users land on the choices.
        queueMicrotask(() => this.host.nativeElement.querySelector('.cookie-banner')?.focus());
      }
    });
  }
}
