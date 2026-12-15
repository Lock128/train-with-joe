import { bootstrapApplication } from '@angular/platform-browser';
import type { BootstrapContext } from '@angular/platform-browser';
import { ShellComponent } from './app/shell.component';
import { config } from './app/app.config.server';

// Used only at build time to prerender the static pages. Dash0 is never imported here.
const bootstrap = (context: BootstrapContext) => bootstrapApplication(ShellComponent, config, context);

export default bootstrap;
