import { App, Stack } from 'aws-cdk-lib';
import { Match, Template } from 'aws-cdk-lib/assertions';
import { Code, Function as LambdaFunction, Runtime } from 'aws-cdk-lib/aws-lambda';
import { describe, expect, it } from 'vitest';

import { applyOtelTracingToLambdas, OTEL_NODEJS_LAYER_NAME } from '../lib/util/otel-lambda-tracing-aspect';

function synth(props: { otlpEndpoint?: string; otlpHeaders?: string }, runtime: Runtime = Runtime.NODEJS_20_X) {
  const app = new App();
  const stack = new Stack(app, 'S', { env: { account: '111111111111', region: 'eu-central-1' } });
  new LambdaFunction(stack, 'F', {
    runtime,
    handler: 'index.handler',
    code: Code.fromInline('exports.handler = async () => {}'),
  });
  applyOtelTracingToLambdas(app, { namespace: 'prod', ...props });
  return Template.fromStack(stack);
}

describe('OtelLambdaTracingAspect', () => {
  it('adds the layer, wrapper and OTLP env for Node.js functions when an endpoint is set', () => {
    synth({ otlpEndpoint: 'https://example.invalid', otlpHeaders: 'a=b' }).hasResourceProperties(
      'AWS::Lambda::Function',
      {
        Layers: [`arn:aws:lambda:eu-central-1:184161586896:layer:${OTEL_NODEJS_LAYER_NAME}`],
        Environment: {
          Variables: Match.objectLike({
            AWS_LAMBDA_EXEC_WRAPPER: '/opt/otel-handler',
            OTEL_TRACES_EXPORTER: 'otlp',
            OTEL_EXPORTER_OTLP_ENDPOINT: 'https://example.invalid',
            OTEL_EXPORTER_OTLP_HEADERS: 'a=b',
            OTEL_RESOURCE_ATTRIBUTES: 'deployment.environment.name=prod,service.namespace=train-with-joe',
          }),
        },
      },
    );
  });

  it('adds nothing without an endpoint', () => {
    const fn = Object.values(synth({}).findResources('AWS::Lambda::Function'))[0];
    expect(fn.Properties.Layers).toBeUndefined();
    expect(fn.Properties.Environment).toBeUndefined();
  });

  it('adds env but no layer for non-Node.js runtimes', () => {
    const t = synth({ otlpEndpoint: 'https://example.invalid' }, Runtime.PYTHON_3_12);
    const fn = Object.values(t.findResources('AWS::Lambda::Function'))[0];
    expect(fn.Properties.Layers).toBeUndefined();
    expect(fn.Properties.Environment.Variables.AWS_LAMBDA_EXEC_WRAPPER).toBeUndefined();
    expect(fn.Properties.Environment.Variables.OTEL_EXPORTER_OTLP_ENDPOINT).toBe('https://example.invalid');
  });
});
