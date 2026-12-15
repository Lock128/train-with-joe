import { Injectable, inject } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import type { ProfileCardData } from '../models/profile-card.model';
import { SeoService } from './seo.service';

@Injectable({
  providedIn: 'root',
})
export class MetaService {
  private readonly seo = inject(SeoService);
  private readonly defaultTitle = 'Train with Joe Profile Cards';
  private readonly defaultDescription = 'View user statistics and achievements on Train with Joe';

  constructor(
    private meta: Meta,
    private title: Title,
  ) {}

  /** Used when a profile cannot be shown (not found, load error). Never indexed. */
  setDefaultTags(): void {
    this.seo.applyNoIndex({
      title: this.defaultTitle,
      description: this.defaultDescription,
      path: window.location.pathname,
    });
  }

  /** User profile cards are dynamic, user-generated pages: noindex, follow. */
  setProfileCardTags(profileData: ProfileCardData, userId: string): void {
    this.seo.applyNoIndex({
      title: `${profileData.displayName}'s Train with Joe Profile`,
      description: `${profileData.metrics.uniquePosts} unique posts (${profileData.metrics.totalPostsAcrossNetworks} total across networks) published on ${profileData.metrics.connectedPlatforms} platforms. ${profileData.metrics.currentStreak} day current streak.`,
      path: `/${userId}`,
      type: 'profile',
    });
  }

  /** The leaderboard is the indexable page of this site. */
  setLeaderboardTags(): void {
    this.seo.applyLeaderboard(this.currentPath());
  }

  /** Tag leaderboards (/leaderboard/tags/:tagName) are dynamic: noindex, follow. */
  setTagLeaderboardTags(tagName: string): void {
    this.seo.applyNoIndex({
      title: `Posts tagged ${tagName} | Train with Joe`,
      description: `Most active users on Train with Joe for the tag ${tagName}.`,
      path: `/leaderboard/tags/${tagName}`,
    });
  }

  private currentPath(): string {
    const path = window.location.pathname.replace(/\/+$/, '');
    return path === '' || path === '/' ? '/leaderboard' : path;
  }
}
