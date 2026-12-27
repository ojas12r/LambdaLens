# LambdaLens

Finds the AWS Lambda function that is running up a bill, then reads its logs to work out why.

![A lens in a steel ring over a sheet of paper. The paper is printed with the name LambdaLens and rises into hills where a bill was high](docs/screenshot.jpg)

**Live: [lambdalens-mu.vercel.app](https://lambdalens-mu.vercel.app)**. The demo there runs the real check on a sample bill. Its explanations were written in advance, and it doesn't call the model.

The front page is a sample bill printed on a sheet of paper. The paper rises with what each function cost in each hour. Scrolling moves a lens over it: it finds the function that grew the most, and up close its printed lines turn out to be log messages.

**Stack:** Next.js, TypeScript, LangGraph, Groq (Llama 3.3 70B), AWS Athena and CloudWatch, Supabase, Upstash Vector, Three.js, Docker.

## Run it

```bash
docker compose up --build
```

Opens at http://localhost:3000, with LocalStack standing in for AWS. The demo needs no keys. To investigate, copy `.env.example` to `.env` and fill in the keys below.

Without Docker: `bun install`, then `bun run dev`. For local AWS data, `npm run localstack:up` and `npm run localstack:seed`.

| Variable | Needed for |
|---|---|
| `GROQ_API_KEY` | The investigator |
| `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | Saving what it finds |
| `UPSTASH_VECTOR_REST_URL`, `UPSTASH_VECTOR_REST_TOKEN` | Looking up past spikes |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Limiting webhook calls |
| `INGEST_WEBHOOK_SECRET`, `CRON_SECRET` | Checking who calls the webhook and the daily job |

## How it works

| Step | What happens |
|---|---|
| The bill | Athena adds up each function's last hours and the same number before them. A spike is 50% growth and more than $1. It returns the one that grew the most |
| The logs | CloudWatch gives up to 50 recent errors, timeouts and run reports from that function |
| The past | Upstash Vector gives the three earlier spikes that read most like this one |
| The answer | The model chooses which of these to open, then writes the likely cause, the evidence, the cost of leaving it, a fix, and how sure it is |

```
lib/ingest/spikes.ts      the rule for a spike, with no AWS in it
lib/ingest/athena.ts      -> lib/agent/tools.ts -> lib/agent/graph.ts -> app/api
lib/ingest/cloudwatch.ts  ->
```

## Tests

```bash
npm test
```

They check the rule for a spike, that every number on the front page comes from the sample bill, that every log line printed there is one that the seed script writes, and that every function that can jump in the demo has an explanation that matches its logs.

## The front page

It is one Three.js scene in `components/scene`, with no models or images. The bill is read by the same code that finds spikes. The lens bends each ray of light at both of its faces and follows it to the paper, so what it magnifies is drawn sharp instead of enlarged. Scroll position sets the time and time sets everything else, so scrolling back shows the same picture. With reduced motion, or without WebGL or JavaScript, the page shows the same words with still pictures.

## The demo

`/dashboard` shows the same sheet, with controls beside it. The check for a spike runs in the browser: move the hour or the number of hours to compare, and it runs again on the sample bill. Hours that have not come yet are blank paper. Opening a function brings the lens down to its logs, next to the likely cause and the fix.

With an account connected, the same page reads its saved hourly costs and reports from Supabase, and questions go to the model.

```
components/scene    the sheet, the lens and the renderer, used by both pages
components/landing  the front page: scroll position to camera
components/desk     the demo: controls to camera
lib/bill            the bill, the check at a given hour, and the prepared explanations
```

## Limits

- It reports one function at a time, even when several jump together.
- A function with no earlier cost counts as 100% growth.
- Nobody has measured how often its explanations are right.
- It reads AWS Lambda. Vercel can be picked on the setup page, but its usage is not read yet.
- Keys typed into the setup page are kept in HTTP-only cookies for a week, unencrypted. Use a read-only key.

Built by Ojas Raghav, Krishna Goyal and Keshav Agrawal. History is in [CHANGELOG.md](CHANGELOG.md).
