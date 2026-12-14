import { beforeAll, describe, expect, test } from 'vitest';
import { App } from 'aws-cdk-lib';
import { Template } from 'aws-cdk-lib/assertions';

import { BaseStack } from '../lib/base-stack';
import { APIStack } from '../lib/api-stack';
import { SubscriptionStack } from '../lib/subscription-stack';

const EXPECTED_RUNTIME = 'nodejs24.x';

/**
 * Returns the Runtime of every Node.js Lambda function in the template, keyed by logical ID.
 */
function nodejsRuntimes(template: Template): Record<string, string> {
  const functions = template.findResources('AWS::Lambda::Function');
  const runtimes: Record<string, string> = {};
  for (const [logicalId, resource] of Object.entries(functions)) {
    const runtime = (resource as { Properties?: { Runtime?: unknown } }).Properties?.Runtime;
    if (typeof runtime === 'string' && runtime.startsWith('nodejs')) {
      runtimes[logicalId] = runtime;
    }
  }
  return runtimes;
}

describe('Lambda runtime', () => {
  const templates: Record<string, Template> = {};

  // Synthesize the stacks ONCE and reuse across all tests
  beforeAll(() => {
    const app = new App();
    const env = { account: '123456789012', region: 'us-east-1' };

    const baseStack = new BaseStack(app, 'TestBaseStack', { env, namespace: 'test' });

    const apiStack = new APIStack(app, 'TestAPIStack', {
      env,
      namespace: 'test',
      userPool: baseStack.userPool,
      usersTable: baseStack.usersTable,
      subscriptionsTable: baseStack.subscriptionsTable,
      vocabularyListsTable: baseStack.vocabularyListsTable,
      trainingsTable: baseStack.trainingsTable,
      usageCountersTable: baseStack.usageCountersTable,
      wordMasteryTable: baseStack.wordMasteryTable,
      achievementsTable: baseStack.achievementsTable,
      assetsBucket: baseStack.assetsBucket,
    });

    const subscriptionStack = new SubscriptionStack(app, 'TestSubscriptionStack', {
      env,
      namespace: 'test',
      table: baseStack.subscriptionsTable,
    });

    templates.BaseStack = Template.fromStack(baseStack);
    templates.APIStack = Template.fromStack(apiStack);
    templates.SubscriptionStack = Template.fromStack(subscriptionStack);
  }, 120_000); // generous timeout for the single synth

  test.each(['BaseStack', 'APIStack', 'SubscriptionStack'])(
    '%s Node.js Lambda functions use the nodejs24.x runtime',
    (stackName) => {
      const runtimes = nodejsRuntimes(templates[stackName]);

      expect(Object.keys(runtimes).length).toBeGreaterThan(0);
      for (const [logicalId, runtime] of Object.entries(runtimes)) {
        expect({ logicalId, runtime }).toEqual({ logicalId, runtime: EXPECTED_RUNTIME });
      }
    },
  );
});
