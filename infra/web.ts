import { existsSync } from "node:fs";
import { CfnOutput, Fn, RemovalPolicy, Stack } from "aws-cdk-lib";
import type { HttpApi } from "aws-cdk-lib/aws-apigatewayv2";
import {
  AllowedMethods, CachePolicy, Distribution, Function as CfFunction, FunctionCode, FunctionEventType,
  FunctionRuntime, OriginRequestPolicy, PriceClass, ViewerProtocolPolicy,
} from "aws-cdk-lib/aws-cloudfront";
import { HttpOrigin, S3BucketOrigin } from "aws-cdk-lib/aws-cloudfront-origins";
import { BlockPublicAccess, Bucket } from "aws-cdk-lib/aws-s3";
import { BucketDeployment, Source } from "aws-cdk-lib/aws-s3-deployment";

// Website hosting (Person 3): a private S3 bucket behind CloudFront. One address serves both the
// site and the API (/api/* is forwarded to the HTTP API), so the browser never needs CORS.
// Build the site first (`npm run build` in web/). Without web/dist this is skipped, so CI synth works.
export function addWeb(stack: Stack, api: HttpApi): Distribution | undefined {
  if (!existsSync("web/dist/index.html")) {
    console.warn("web/dist not found: skipping website hosting. Run `npm run build` in web/ first.");
    return undefined;
  }

  const bucket = new Bucket(stack, "SiteBucket", {
    blockPublicAccess: BlockPublicAccess.BLOCK_ALL,
    enforceSSL: true,
    removalPolicy: RemovalPolicy.DESTROY, // dev/hackathon: `cdk destroy` also removes the site
    autoDeleteObjects: true,
  });

  // Any address without a file extension is a page of the single-page app, so serve index.html.
  // (Not done with error pages, because that would also turn API 404s into HTML.)
  const spa = new CfFunction(stack, "SpaRewrite", {
    runtime: FunctionRuntime.JS_2_0,
    code: FunctionCode.fromInline(
      "function handler(event){var r=event.request;if(r.uri.indexOf('.')===-1){r.uri='/index.html';}return r;}",
    ),
  });
  const stripApi = new CfFunction(stack, "StripApiPrefix", {
    runtime: FunctionRuntime.JS_2_0,
    code: FunctionCode.fromInline(
      "function handler(event){var r=event.request;r.uri=r.uri.replace(/^\\/api/,'')||'/';return r;}",
    ),
  });

  const apiHost = Fn.select(2, Fn.split("/", api.apiEndpoint));
  const distribution = new Distribution(stack, "Site", {
    defaultRootObject: "index.html",
    priceClass: PriceClass.PRICE_CLASS_100,
    defaultBehavior: {
      origin: S3BucketOrigin.withOriginAccessControl(bucket),
      viewerProtocolPolicy: ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
      functionAssociations: [{ function: spa, eventType: FunctionEventType.VIEWER_REQUEST }],
    },
    additionalBehaviors: {
      "/api/*": {
        origin: new HttpOrigin(apiHost),
        allowedMethods: AllowedMethods.ALLOW_ALL,
        cachePolicy: CachePolicy.CACHING_DISABLED,
        originRequestPolicy: OriginRequestPolicy.ALL_VIEWER_EXCEPT_HOST_HEADER,
        viewerProtocolPolicy: ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
        functionAssociations: [{ function: stripApi, eventType: FunctionEventType.VIEWER_REQUEST }],
      },
    },
  });

  new BucketDeployment(stack, "SiteFiles", {
    sources: [Source.asset("web/dist")],
    destinationBucket: bucket,
    distribution,
    distributionPaths: ["/*"],
  });

  new CfnOutput(stack, "WebUrl", { value: `https://${distribution.distributionDomainName}` });
  return distribution;
}
