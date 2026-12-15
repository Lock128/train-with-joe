import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslationService } from '../services/translation.service';
import { ConsentService } from '../consent/consent.service';

/** Shown for unknown paths. Prerendered as 404.html (see scripts/generate-404.mjs) and marked noindex. */
@Component({
  selector: 'app-not-found',
  standalone: true,
  imports: [RouterLink],
  template: `
    <div class="legal-page">
      <div class="container">
        <nav class="nav">
          <a routerLink="/" class="logo-text">Train with Joe</a>
          <button class="btn-lang-dark" (click)="i18n.toggleLanguage()">
            {{ i18n.currentLang() === 'en' ? '🇩🇪 DE' : '🇬🇧 EN' }}
          </button>
        </nav>

        <main class="legal-content">
          <h1>{{ i18n.t('notFound.title') }}</h1>
          <p>{{ i18n.t('notFound.text') }}</p>
          <p>
            <a routerLink="/">{{ i18n.t('notFound.home') }}</a>
          </p>
        </main>

        <footer class="legal-footer" [attr.aria-label]="i18n.t('footer.legalNav')">
          <a routerLink="/privacy">{{ i18n.t('footer.privacy') }}</a>
          <span class="separator">•</span>
          <a routerLink="/terms">{{ i18n.t('footer.terms') }}</a>
          <span class="separator">•</span>
          <a routerLink="/impressum">{{ i18n.t('footer.impressum') }}</a>
          <span class="separator">•</span>
          <a routerLink="/delete-data">{{ i18n.t('footer.deleteData') }}</a>
          <span class="separator">•</span>
          <button type="button" class="link-button" (click)="consent.openSettings()">
            {{ i18n.t('footer.cookieSettings') }}
          </button>
        </footer>
      </div>
    </div>
  `,
  styleUrls: ['./legal.component.css'],
})
export class NotFoundComponent {
  constructor(
    public i18n: TranslationService,
    public consent: ConsentService,
  ) {}
}
