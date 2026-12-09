import { Routes } from '@angular/router';
import { DeleteDataComponent } from './pages/delete-data.component';
import { HomeComponent } from './pages/home.component';
import { ImpressumComponent } from './pages/impressum.component';
import { NotFoundComponent } from './pages/not-found.component';
import { PrivacyComponent } from './pages/privacy.component';
import { TermsComponent } from './pages/terms.component';

// data.seo is the path of the matching entry in seo/routes.seo.json.
export const routes: Routes = [
  { path: '', component: HomeComponent, data: { seo: '/' } },
  { path: 'privacy', component: PrivacyComponent, data: { seo: '/privacy' } },
  { path: 'terms', component: TermsComponent, data: { seo: '/terms' } },
  { path: 'impressum', component: ImpressumComponent, data: { seo: '/impressum' } },
  { path: 'delete-data', component: DeleteDataComponent, data: { seo: '/delete-data' } },
  // Prerendered once and turned into 404.html by scripts/generate-404.mjs.
  { path: '404', component: NotFoundComponent, data: { seo: '/404' } },
  { path: '**', component: NotFoundComponent, data: { seo: '/404' } },
];
