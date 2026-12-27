# Changelog

## 2.1

The demo, rebuilt to match the front page.

### Fixed

1. **The demo showed figures that nothing had measured.** Its "baseline" was the cost times 0.6 plus a sine wave, a missing confidence was shown as 90%, and the health score was made up. They are gone. Every figure now comes from the sample bill.
2. **The demo and the front page showed different bills.** Both now read the same file.

### Changed

- The demo runs the check for a spike in the browser, at any hour and over 1, 2, 3 or 6 hours.
- The sheet and the lens are in the demo too. Opening a function brings the lens down to its logs.
- The setup page matches.
- Tailwind, Tremor and three other packages are gone.

## 2.0

A new front page, and fixes found while putting the site live in December 2026.

### Fixed

1. **Steady functions looked like spikes.** The local cost check set one more hour of cost against each period than it should. For the last hour of the sample bill it compared two hours with one, and flagged four functions whose cost had not changed. Both periods now have the same length. The Athena query was not affected.
2. **The site could not be built without a Groq key.** The model is now made on first use.
3. **The demo chat showed an error.** It looked for a cookie that scripts can't read, so it never knew it was in the demo. It now gives its prepared answers and says that they are prepared.
4. **The setup page said that keys were encrypted.** They are not. It now says how they are kept.

### Changed

- New front page: the sample bill as a printed sheet, seen through a lens.
- The old page's figures for spend monitored, anomalies resolved and accuracy are gone. Nothing had measured them.
- The app is called LambdaLens everywhere. It was Aegis.
- Next.js 14.2.0 to 14.2.35, for its security fixes.
- Tests and CI.

## 1.0

March 2026. Dashboard, LangGraph investigator, Athena and CloudWatch readers, LocalStack.
