/**
 * esbuild emits CommonJS exports as non-configurable getters
 * (`Object.defineProperty(exports, 'handler', { get, enumerable })`). The OpenTelemetry Lambda
 * layer (see otel-lambda-tracing-aspect.ts) wraps `module.exports.handler`, which then fails with
 * "Cannot redefine property: handler" and every invocation errors. Copying the exports onto a
 * plain object makes them writable and configurable. Spread this into the `bundling` options of
 * every CommonJS NodejsFunction.
 */
export const OTEL_COMPATIBLE_BUNDLING_FOOTER = {
  footer: 'module.exports = Object.assign({}, module.exports);',
} as const;
