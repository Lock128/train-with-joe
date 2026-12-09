import { HttpResponse, provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import type { HttpInterceptorFn } from '@angular/common/http';
import { mergeApplicationConfig } from '@angular/core';
import type { ApplicationConfig } from '@angular/core';
import { provideServerRendering, withRoutes } from '@angular/ssr';
import { of } from 'rxjs';
import competitorConfig from '../assets/config/competitors.json';
import { appConfig } from './app.config';
import { serverRoutes } from './app.routes.server';

/**
 * During prerendering the competitor data is read from the JSON file bundled at build time,
 * so no HTTP server is needed. In the browser the same URL is fetched normally.
 */
const competitorDataInterceptor: HttpInterceptorFn = (req, next) => {
  if (req.method === 'GET' && /(^|\/)assets\/config\/competitors\.json(\?.*)?$/.test(req.url)) {
    return of(new HttpResponse({ status: 200, body: competitorConfig }));
  }
  return next(req);
};

const serverConfig: ApplicationConfig = {
  providers: [
    provideServerRendering(withRoutes(serverRoutes)),
    provideHttpClient(withFetch(), withInterceptors([competitorDataInterceptor])),
  ],
};

export const config = mergeApplicationConfig(appConfig, serverConfig);
