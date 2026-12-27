/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "standalone",
  experimental: {
    // The demo reads the sample bill when it is asked for, so the file has to travel with it.
    outputFileTracingIncludes: { "/dashboard": ["./scripts/localstack/data/*.csv"] },
    serverComponentsExternalPackages: [
      "@aws-sdk/client-athena",
      "@aws-sdk/client-cloudwatch-logs",
      "@aws-sdk/client-s3",
    ],
  },
};

module.exports = nextConfig;
