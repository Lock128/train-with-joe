import { describe, expect, test } from 'vitest';
import { App } from 'aws-cdk-lib';
import { Template, Match } from 'aws-cdk-lib/assertions';

import { DistributionStack } from '../lib/distribution-stack';

function synth(): Template {
  const app = new App();
  const stack = new DistributionStack(app, 'TestDistributionStack', {
    env: { account: '123456789012', region: 'us-east-1' },
    namespace: 'test',
  });
  return Template.fromStack(stack);
}

describe('DistributionStack SEO behaviour', () => {
  test('join page returns real 404s from /404.html, the app keeps the SPA fallback', { timeout: 60000 }, () => {
    const template = synth();
    template.hasResourceProperties('AWS::CloudFront::Distribution', {
      DistributionConfig: Match.objectLike({
        Comment: Match.stringLikeRegexp('Join Page'),
        CustomErrorResponses: Match.arrayWith([
          { ErrorCode: 403, ResponseCode: 404, ResponsePagePath: '/404.html' },
          { ErrorCode: 404, ResponseCode: 404, ResponsePagePath: '/404.html' },
        ]),
      }),
    });
    template.hasResourceProperties('AWS::CloudFront::Distribution', {
      DistributionConfig: Match.objectLike({
        Comment: Match.stringLikeRegexp('Frontend'),
        CustomErrorResponses: Match.arrayWith([
          { ErrorCode: 404, ResponseCode: 200, ResponsePagePath: '/index.html' },
        ]),
      }),
    });
  });

  test('app is noindex, public site has a viewer-request function and security headers', { timeout: 60000 }, () => {
    const template = synth();
    template.resourceCountIs('AWS::CloudFront::Function', 1);
    template.hasResourceProperties('AWS::CloudFront::ResponseHeadersPolicy', {
      ResponseHeadersPolicyConfig: Match.objectLike({
        CustomHeadersConfig: { Items: [Match.objectLike({ Header: 'X-Robots-Tag', Value: 'noindex, nofollow' })] },
      }),
    });
    template.hasResourceProperties('AWS::CloudFront::ResponseHeadersPolicy', {
      ResponseHeadersPolicyConfig: Match.objectLike({
        SecurityHeadersConfig: Match.objectLike({ ContentTypeOptions: { Override: true } }),
      }),
    });
  });
});
