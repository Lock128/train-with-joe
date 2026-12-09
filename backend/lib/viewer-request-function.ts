export interface ViewerRequestOptions {
  /** Canonical host. Requests for any other host get a 301 to it. Omit when no custom domain exists. */
  canonicalHost?: string;
  /** Map extensionless paths such as /de or /de/ to /de/index.html (prerendered multi-page sites). */
  rewriteToIndex: boolean;
}

/**
 * Source for a CloudFront Function (cloudfront-js-2.0, viewer-request).
 *
 * - 301 to the canonical host (for example from the *.cloudfront.net default domain).
 * - 301 from /index.html, /<path>/index.html and /<path>/ to /<path>, the canonical URL form.
 * - Optionally rewrites /<path> to /<path>/index.html, because S3 does not resolve directory indexes.
 *
 * The code is plain ES5-style JavaScript so backend tests can evaluate it directly.
 */
export function buildViewerRequestCode({ canonicalHost, rewriteToIndex }: ViewerRequestOptions): string {
  return `function handler(event) {
  var request = event.request;
  var canonicalHost = ${JSON.stringify(canonicalHost ?? '')};
  var rewriteToIndex = ${rewriteToIndex ? 'true' : 'false'};
  var uri = request.uri;
  var hostHeader = request.headers.host;
  var host = hostHeader ? hostHeader.value : '';

  var path = uri;
  if (path.length >= 11 && path.slice(-11) === '/index.html') {
    path = path.slice(0, -10);
  }
  if (path.length > 1 && path.charAt(path.length - 1) === '/') {
    path = path.slice(0, -1);
  }

  var wrongHost = canonicalHost !== '' && host !== '' && host !== canonicalHost;
  if (wrongHost || path !== uri) {
    var parts = [];
    var qs = request.querystring || {};
    Object.keys(qs).forEach(function (key) {
      var entry = qs[key];
      if (entry.multiValue) {
        entry.multiValue.forEach(function (item) {
          parts.push(key + '=' + item.value);
        });
      } else {
        parts.push(key + '=' + entry.value);
      }
    });
    var target = 'https://' + (canonicalHost !== '' ? canonicalHost : host) + path + (parts.length ? '?' + parts.join('&') : '');
    return {
      statusCode: 301,
      statusDescription: 'Moved Permanently',
      headers: { location: { value: target } }
    };
  }

  if (rewriteToIndex && uri !== '/') {
    var last = uri.slice(uri.lastIndexOf('/') + 1);
    if (last.indexOf('.') === -1) {
      request.uri = uri + '/index.html';
    }
  }
  return request;
}
`;
}
