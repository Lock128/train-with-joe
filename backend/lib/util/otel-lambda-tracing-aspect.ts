import { Aspects, Stack, type IAspect } from 'aws-cdk-lib';
import { Function as LambdaFunction, LayerVersion, RuntimeFamily } from 'aws-cdk-lib/aws-lambda';
import type { IConstruct } from 'constructs';

export interface OtelLambdaTracingAspectProps {
  /** Deployment namespace (sandbox-xxx, beta, prod). */
  namespace: string;
  /** Base OTLP endpoint, e.g. https://ingress.eu-west-1.aws.dash0.com. Optional. */
  otlpEndpoint?: string;
  /** OTLP headers, `Authorization=Bearer <token>,Dash0-Dataset=<dataset>`. Optional. */
  otlpHeaders?: string;
}

/**
 * Community OpenTelemetry Node.js Lambda layer
 * (https://github.com/open-telemetry/opentelemetry-lambda, release layer-nodejs/0.24.0).
 */
const OTEL_NODEJS_LAYER_ACCOUNT = '184161586896';
export const OTEL_NODEJS_LAYER_NAME = 'opentelemetry-nodejs-0_24_0:1';

/** Instrumentations the layer loads. A short list keeps the cold start small. */
export const OTEL_NODE_INSTRUMENTATIONS = 'aws-lambda,aws-sdk,http,undici';

/**
 * Opt-in backend tracing. Only when an OTLP endpoint is provided at synth time, every Lambda gets
 * the OTLP exporter configuration and Node.js functions also get the OpenTelemetry Lambda layer and
 * its wrapper. Without an endpoint this aspect changes nothing. OTEL_SERVICE_NAME is left to
 * LambdaServiceNameAspect so each function keeps its own service name.
 */
export class OtelLambdaTracingAspect implements IAspect {
  constructor(private readonly props: OtelLambdaTracingAspectProps) {}

  visit(node: IConstruct): void {
    if (!(node instanceof LambdaFunction)) return;
    const { namespace, otlpEndpoint, otlpHeaders } = this.props;
    if (!otlpEndpoint) return;

    const deploymentEnv = namespace.startsWith('sandbox') ? 'sandbox' : namespace;
    node.addEnvironment(
      'OTEL_RESOURCE_ATTRIBUTES',
      `deployment.environment.name=${deploymentEnv},service.namespace=train-with-joe`,
    );
    node.addEnvironment('OTEL_EXPORTER_OTLP_ENDPOINT', otlpEndpoint);
    node.addEnvironment('OTEL_EXPORTER_OTLP_PROTOCOL', 'http/protobuf');
    if (otlpHeaders) node.addEnvironment('OTEL_EXPORTER_OTLP_HEADERS', otlpHeaders);

    // The layer only works for Node.js handlers (not container images or other runtimes).
    if (node.runtime.family !== RuntimeFamily.NODEJS) return;
    node.addLayers(
      LayerVersion.fromLayerVersionArn(
        node,
        'OtelNodejsLayer',
        `arn:aws:lambda:${Stack.of(node).region}:${OTEL_NODEJS_LAYER_ACCOUNT}:layer:${OTEL_NODEJS_LAYER_NAME}`,
      ),
    );
    node.addEnvironment('AWS_LAMBDA_EXEC_WRAPPER', '/opt/otel-handler');
    node.addEnvironment('OTEL_NODE_ENABLED_INSTRUMENTATIONS', OTEL_NODE_INSTRUMENTATIONS);
    node.addEnvironment('OTEL_TRACES_EXPORTER', 'otlp');
    // Only traces are exported. Metrics and logs stay in CloudWatch.
    node.addEnvironment('OTEL_METRICS_EXPORTER', 'none');
    node.addEnvironment('OTEL_LOGS_EXPORTER', 'none');
  }
}

export function applyOtelTracingToLambdas(scope: IConstruct, props: OtelLambdaTracingAspectProps): void {
  Aspects.of(scope).add(new OtelLambdaTracingAspect(props));
}
