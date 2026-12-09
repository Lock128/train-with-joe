import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { NavHeaderComponent } from './components/nav-header/nav-header.component';
import { ConsentService } from './consent/consent.service';
import { CookieBannerComponent } from './consent/cookie-banner.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, NavHeaderComponent, CookieBannerComponent],
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.css'],
})
export class AppComponent {
  title = 'Train with Joe Profile Cards';
  currentYear = new Date().getFullYear();
  protected readonly consent = inject(ConsentService);
}
