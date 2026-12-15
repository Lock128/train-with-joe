import { Component, DestroyRef, afterNextRender, inject } from '@angular/core';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { CookieBannerComponent } from './consent/cookie-banner.component';
import { SeoService } from './services/seo.service';
import { TranslationService } from './services/translation.service';

@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [RouterOutlet, CookieBannerComponent],
  template: '<router-outlet></router-outlet><app-cookie-banner></app-cookie-banner>',
})
export class ShellComponent {
  constructor() {
    const router = inject(Router);
    const seo = inject(SeoService);
    const i18n = inject(TranslationService);

    const subscription = router.events
      .pipe(filter((event) => event instanceof NavigationEnd))
      .subscribe(() => seo.applyForSnapshot(router.routerState.snapshot.root));
    inject(DestroyRef).onDestroy(() => subscription.unsubscribe());

    // Prerendered pages are English. The visitor's language is applied after hydration.
    afterNextRender(() => i18n.restorePreferredLanguage());
  }
}
