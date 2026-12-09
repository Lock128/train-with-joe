import * as cdk from 'aws-cdk-lib';
import { RemovalPolicy } from 'aws-cdk-lib';
import type { Construct } from 'constructs';
import { BlockPublicAccess, Bucket } from 'aws-cdk-lib/aws-s3';
import { S3BucketOrigin } from 'aws-cdk-lib/aws-cloudfront-origins';
import {
  Distribution,
  ViewerProtocolPolicy,
  CachePolicy,
  Function as CloudFrontFunction,
  FunctionCode,
  FunctionEventType,
  FunctionRuntime,
  HeadersFrameOption,
  HeadersReferrerPolicy,
  ResponseHeadersPolicy,
} from 'aws-cdk-lib/aws-cloudfront';
import { buildViewerRequestCode } from './viewer-request-function';
import { Certificate } from 'aws-cdk-lib/aws-certificatemanager';
import type { ICertificate } from 'aws-cdk-lib/aws-certificatemanager';

interface DistributionStackProps extends cdk.StackProps {
  namespace: string;
}

/**
 * CDK Stack for CloudFront distributions
 * Creates S3 buckets and CloudFront distributions for frontend (Flutter) and join page (Angular).
 * Buckets live in this stack to avoid cross-stack dependency cycles with OAC.
 */
export class DistributionStack extends cdk.Stack {
  public readonly frontendDistribution: Distribution;
  public readonly joinPageDistribution: Distribution;
  public readonly frontendBucket: Bucket;
  public readonly joinPageBucket: Bucket;

  constructor(scope: Construct, id: string, props: DistributionStackProps) {
    super(scope, id, props);

    const { namespace } = props;

    // Import the certificate ARN from the CertificateStack (deployed in us-east-1).
    // When not set, distributions are created without custom domains (e.g. during CertificateStack-only deploy).
    const certificateArn = process.env.CERTIFICATE_ARN;
    const certificate = certificateArn
      ? Certificate.fromCertificateArn(this, 'ImportedCertificate', certificateArn)
      : undefined;

    // Determine custom domain names based on namespace
    // prod: trainwithjoe.app / app.trainwithjoe.app
    // other: <namespace>.trainwithjoe.app / app.<namespace>.trainwithjoe.app
    const baseDomain = 'trainwithjoe.app';
    const isProduction = namespace === 'prod' || namespace === 'production';
    const joinPageDomain = isProduction ? baseDomain : `${namespace}.${baseDomain}`;
    const frontendDomain = isProduction ? `app.${baseDomain}` : `app.${namespace}.${baseDomain}`;

    // Create hosting buckets
    this.frontendBucket = new Bucket(this, 'FrontendBucket', {
      bucketName: `train-with-joe-frontend-${namespace}`,
      blockPublicAccess: BlockPublicAccess.BLOCK_ALL,
      removalPolicy: RemovalPolicy.DESTROY,
      autoDeleteObjects: true,
    });

    this.joinPageBucket = new Bucket(this, 'JoinPageBucket', {
      bucketName: `train-with-joe-join-page-${namespace}`,
      blockPublicAccess: BlockPublicAccess.BLOCK_ALL,
      removalPolicy: RemovalPolicy.DESTROY,
      autoDeleteObjects: true,
    });

    // Frontend distribution (Flutter web app)
    this.frontendDistribution = this.createSpaDistribution(
      'FrontendDistribution',
      `Train with Joe ${namespace} - Frontend`,
      this.frontendBucket,
      certificate,
      frontendDomain,
      { kind: 'app' },
    );

    // Join page distribution (Angular landing page)
    this.joinPageDistribution = this.createSpaDistribution(
      'JoinPageDistribution',
      `Train with Joe ${namespace} - Join Page`,
      this.joinPageBucket,
      certificate,
      joinPageDomain,
      { kind: 'public', canonicalHost: certificate ? joinPageDomain : undefined },
    );

    // Outputs
    new cdk.CfnOutput(this, 'FrontendDistributionId', {
      value: this.frontendDistribution.distributionId,
      description: 'Frontend CloudFront distribution ID',
    });
    new cdk.CfnOutput(this, 'FrontendDistributionDomainName', {
      value: this.frontendDistribution.distributionDomainName,
      description: 'Frontend CloudFront domain name',
    });
    new cdk.CfnOutput(this, 'FrontendBucketName', {
      value: this.frontendBucket.bucketName,
      description: 'S3 bucket for frontend hosting',
    });
    new cdk.CfnOutput(this, 'JoinPageDistributionId', {
      value: this.joinPageDistribution.distributionId,
      description: 'Join page CloudFront distribution ID',
    });
    new cdk.CfnOutput(this, 'JoinPageDistributionDomainName', {
      value: this.joinPageDistribution.distributionDomainName,
      description: 'Join page CloudFront domain name',
    });
    new cdk.CfnOutput(this, 'JoinPageBucketName', {
      value: this.joinPageBucket.bucketName,
      description: 'S3 bucket for join page hosting',
    });
  }

  private createSpaDistribution(
    id: string,
    comment: string,
    bucket: Bucket,
    certificate: ICertificate | undefined,
    domainName: string,
    mode: { kind: 'app' } | { kind: 'public'; canonicalHost: string | undefined },
  ): Distribution {
    if (mode.kind === 'app') {
      // Flutter app: private SPA. Keep the SPA fallback, keep it out of search indexes.
      return new Distribution(this, id, {
        comment,
        ...(certificate ? { domainNames: [domainName], certificate } : {}),
        defaultBehavior: {
          origin: S3BucketOrigin.withOriginAccessControl(bucket),
          viewerProtocolPolicy: ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
          cachePolicy: CachePolicy.CACHING_OPTIMIZED,
          responseHeadersPolicy: new ResponseHeadersPolicy(this, `${id}HeadersPolicy`, {
            customHeadersBehavior: {
              customHeaders: [{ header: 'X-Robots-Tag', value: 'noindex, nofollow', override: true }],
            },
          }),
        },
        defaultRootObject: 'index.html',
        errorResponses: [404, 403].map((httpStatus) => ({
          httpStatus,
          responseHttpStatus: 200,
          responsePagePath: '/index.html',
        })),
      });
    }

    // Public prerendered site: real 404 status with a static noindex page, canonical host and paths,
    // /<path> -> /<path>/index.html (S3 has no directory index), security headers.
    const viewerRequest = new CloudFrontFunction(this, `${id}ViewerRequestFunction`, {
      runtime: FunctionRuntime.JS_2_0,
      code: FunctionCode.fromInline(
        buildViewerRequestCode({ canonicalHost: mode.canonicalHost, rewriteToIndex: true }),
      ),
      comment: `${comment}: canonical host and path, directory index`,
    });
    const headers = new ResponseHeadersPolicy(this, `${id}HeadersPolicy`, {
      securityHeadersBehavior: {
        strictTransportSecurity: {
          accessControlMaxAge: cdk.Duration.days(365),
          includeSubdomains: false,
          override: true,
        },
        contentTypeOptions: { override: true },
        frameOptions: { frameOption: HeadersFrameOption.DENY, override: true },
        referrerPolicy: { referrerPolicy: HeadersReferrerPolicy.STRICT_ORIGIN_WHEN_CROSS_ORIGIN, override: true },
      },
    });
    return new Distribution(this, id, {
      comment,
      ...(certificate ? { domainNames: [domainName], certificate } : {}),
      defaultBehavior: {
        origin: S3BucketOrigin.withOriginAccessControl(bucket),
        viewerProtocolPolicy: ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
        cachePolicy: CachePolicy.CACHING_OPTIMIZED,
        compress: true,
        responseHeadersPolicy: headers,
        functionAssociations: [{ function: viewerRequest, eventType: FunctionEventType.VIEWER_REQUEST }],
      },
      defaultRootObject: 'index.html',
      errorResponses: [403, 404].map((httpStatus) => ({
        httpStatus,
        responseHttpStatus: 404,
        responsePagePath: '/404.html',
      })),
    });
  }
}
