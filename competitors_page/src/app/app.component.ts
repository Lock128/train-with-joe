import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ConsentService } from './consent/consent.service';
import { CookieBannerComponent } from './consent/cookie-banner.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, CookieBannerComponent],
  template: `
    <div class="app-container">
      <router-outlet></router-outlet>
    </div>
    <footer class="site-footer">
      <a href="https://trainwithjoe.app/privacy" rel="noopener">Privacy Policy</a>
      <span aria-hidden="true">•</span>
      <button type="button" class="link-button" (click)="consent.openSettings()">Cookie settings</button>
    </footer>
    <app-cookie-banner />
  `,
  styles: [
    `
      .app-container {
        min-height: 100vh;
        font-family:
          'Inter',
          -apple-system,
          BlinkMacSystemFont,
          'Segoe UI',
          Roboto,
          sans-serif;
      }
      .site-footer {
        display: flex;
        justify-content: center;
        gap: 12px;
        padding: 24px 16px;
        font-size: 14px;
        color: #4a5568;
      }
      .site-footer a,
      .link-button {
        color: #2b6cb0;
        background: none;
        border: 0;
        padding: 0;
        font: inherit;
        text-decoration: underline;
        cursor: pointer;
      }
    `,
  ],
})
export class AppComponent {
  title = 'competitors-page';
  protected readonly consent = inject(ConsentService);
}
