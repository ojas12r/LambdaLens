/**
 * The lines printed on the sheet. They are the messages that scripts/localstack/seed.mjs puts into
 * CloudWatch, with its random parts fixed. A test compares the two.
 */
export const LINES_EACH = 8;

const run = (id: string, ms: number, memory: number) => [
  `START RequestId: ${id} Version: $LATEST`,
  `END RequestId: ${id}`,
  `REPORT RequestId: ${id} Duration: ${ms}.00 ms Billed Duration: ${Math.floor(ms / 100) * 100 + 100} ms Memory Size: 256 MB Max Memory Used: ${memory} MB`,
];

function lines(id: string, ms: number, memory: number, said: string[]) {
  const [start, end, report] = run(id, ms, memory);
  const all = [start, ...said.slice(0, 3), end, report, ...said.slice(3)];
  return Array.from({ length: LINES_EACH }, (_, i) => all[i % all.length]);
}

const SHARD = "INFO  Processing DynamoDB Stream shard shardId-8d02f6a91be4";
export const FIELD =
  "ERROR Unhandled exception: Cannot read properties of undefined (reading 'NewImage'). DynamoDB record missing expected schema.";
export const STACK =
  "ERROR Stack trace: TypeError at ETLProcessor.transform (index.js:142:18) at Runtime.handler (index.js:28:12)";

export const LOGS: Record<string, string[]> = {
  "image-processor-prod": lines("7c1e09b4-52af-4d0e-9b61-0f3a8e27d5c2", 731, 96, [
    "INFO  Downloading image from s3://media-uploads-prod/input-2.jpg",
    "ERROR S3 GetObject timeout: Failed to download 'input-2.jpg' from bucket 'media-uploads-prod' after 3 retries. Connection timed out after 12000ms.",
    "ERROR Task timed out after 30000 ms",
    "INFO  Processing image input-5.jpg (2048x1536, 4.2MB)",
    "INFO  Thumbnail generated and uploaded to s3://media-thumbnails-prod/thumb-5.jpg",
  ]),
  "payment-webhook-handler": lines("b20d6f18-94c3-47ea-8a5d-61e7c0f2934b", 412, 71, [
    "INFO  Received Stripe webhook event: payment_intent.succeeded",
    "ERROR Database connection pool exhausted. Max connections (20) reached. Retry 1/3...",
    "ERROR Database connection failed after 3 retries: ECONNREFUSED 10.0.1.42:5432",
  ]),
  "user-auth-service": lines("e85a3c70-1d9b-4f26-b7c4-2a90d6418ef3", 188, 54, [
    "INFO  JWT token issued. TTL: 3600s. Scopes: read,write",
    "WARN  Cold start detected. Init duration: 823ms. Consider provisioned concurrency.",
  ]),
  // LambdaLens asks CloudWatch only for errors, timeouts and reports, so those come twice.
  "data-pipeline-etl": ((r) => [FIELD, STACK, r[2], SHARD, FIELD, STACK, r[1], r[0]])(
    run("4f97b2d1-c06e-4a83-95f8-d3b1e7640a2c", 655, 108)
  ),
  "notification-sender": lines("19ce7a45-f38d-4b02-a6e1-80c5f29d7b36", 274, 62, [
    "INFO  Sending notification batch: 320 recipients via SES",
    "INFO  Batch sent successfully. Delivery rate: 98%. Bounced: 1",
  ]),
  "api-gateway-proxy": lines("d60b81f9-27e4-4c5a-8d13-b94f0e6a72c8", 96, 47, [
    "INFO  Proxying request: GET /api/v2/users?page=12",
    "INFO  Response: 200 OK (96ms). Cache: HIT",
  ]),
  "search-indexer": lines("a3f4d5e2-6b70-4198-9c2f-75e8b10c6d49", 540, 83, [
    "INFO  Indexing batch of 500 documents to Elasticsearch cluster es-prod",
    "INFO  Bulk index complete. 500 docs indexed in 540ms. No errors.",
    "WARN  Batch size is 10 (expected 500). Config BATCH_SIZE may have been changed. Invocation count will increase 50x.",
  ]),
};
