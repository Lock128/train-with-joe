import { initDash0 } from './dash0';
import { bootstrapApplication } from '@angular/platform-browser';
import { ShellComponent } from './app/shell.component';
import { appConfig } from './app/app.config';
import { ConsentService } from './app/consent/consent.service';
import { browserStorage, readConsent, startWhenConsented } from './app/consent/consent-state';

// Dash0 starts only after the visitor accepted in the cookie banner. A stored 'granted' starts it
// before Angular bootstraps so startup and navigation are captured; a later "Accept" starts it then.
const onConsentChange = startWhenConsented(readConsent(browserStorage()), () => initDash0());

bootstrapApplication(ShellComponent, appConfig)
  .then((appRef) => appRef.injector.get(ConsentService).subscribe(onConsentChange))
  .catch((err) => console.error(err));
