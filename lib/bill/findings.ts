/**
 * What the demo says about each function that jumps. They were written in advance from the sample logs in logs.ts.
 * With an account connected, the model writes them instead.
 */
export interface Finding {
  cause: string;
  evidence: string;
  fix: string[];
  sure: string;
}

export const FINDINGS: Record<string, Finding> = {
  "data-pipeline-etl": {
    cause:
      "Some records from the DynamoDB stream have no NewImage, and the code reads it without checking. The run fails, the batch is tried again, and every try is billed.",
    evidence: "3 of its 8 sample runs stop at the same line, index.js:142, with the same error.",
    fix: [
      "Skip records without a NewImage in ETLProcessor.transform. Deletions never have one.",
      "Limit how often the stream retries a batch, and send the ones that still fail to a queue.",
    ],
    sure: "High. Every failed run has the same error at the same line.",
  },
  "payment-webhook-handler": {
    cause:
      "All 20 database connections are in use. New runs wait for one, fail after three tries, and Stripe sends the event again.",
    evidence: "3 of its 8 sample runs end with a refused connection, after the pool ran out.",
    fix: [
      "Put a connection pooler such as RDS Proxy in front of the database.",
      "Answer Stripe first and do the work from a queue, so a slow database doesn’t bring the event back.",
    ],
    sure: "Medium. The logs show the pool running out, but not what is holding the connections.",
  },
  "image-processor-prod": {
    cause:
      "Downloads from S3 hang until they time out. The function waits through every retry, so a run that should take under a second is billed for up to 30.",
    evidence: "4 of its 8 sample runs time out while downloading from media-uploads-prod.",
    fix: [
      "If the function runs inside a VPC, add an S3 gateway endpoint.",
      "Cut the S3 timeout to a few seconds, and retry twice at most.",
    ],
    sure: "Medium. The timeouts are clear, but the logs don’t show why S3 is slow.",
  },
  "search-indexer": {
    cause:
      "The batch size seems to have gone from 500 documents to 10. The same work then takes 50 times as many runs.",
    evidence: "2 of its 8 sample runs warn that the batch size is 10 and that 500 was expected.",
    fix: ["Set BATCH_SIZE back to 500.", "Check the value when the function is deployed."],
    sure: "High. The function warns about it in its own log.",
  },
};

export interface Span {
  name: string;
  start: number;
  /** Milliseconds. */
  length: number;
  late?: boolean;
}
/** One sample run of image-processor-prod, step by step. */
export const SLOW_RUN: Span[] = [
  { name: "API Gateway", start: 0, length: 15 },
  { name: "Cold start", start: 15, length: 800 },
  { name: "S3 download", start: 815, length: 12_000, late: true },
  { name: "Second try", start: 12_815, length: 12_000, late: true },
  { name: "Third try", start: 24_815, length: 350 },
  { name: "Resize", start: 25_165, length: 2_400 },
  { name: "DynamoDB write", start: 27_565, length: 45 },
];
