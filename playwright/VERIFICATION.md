# Verification — 30 December 2026

Actual test execution in an isolated Linux cloud workspace (Node 24.24.0, Playwright Test 1.58.2). Browser download from the official Playwright CDN returned 403 in this environment; the temporary test used a separately npm-distributed Chromium 158.0.8127.0 executable via the documented executable-path override. This is not a dependency of the framework. For normal use install the bundled Chromium from Playwright.

## Direct suite: 3 passed, 0 failed, 0 skipped, 0 flaky

| Test case | Language | Status | Test duration |
|---|---|---|---:|
| BlazeDemo flight purchase (T01–T07) | TypeScript | PASS | 1,189 ms |
| Sauce Demo checkout (T01–T07) | JavaScript | PASS | 1,213 ms |
| Sauce Demo rejects invalid login | JavaScript | PASS | 310 ms |

Runner-reported suite duration 6,893 ms including startup; these timings are functional-test durations, not performance metrics. All targets were the local synthetic fixture, not public sites.

## Runner and workflow contract

- TypeScript compiler: `npx tsc --noEmit` passed.
- `npm run test:runner`: 5 tests passed, including allowlist rejection, failed/incomplete evidence classification, HTTP token enforcement, concurrency lock, form mapping and fail-result presentation.
- Executed both actual workflow Code node bodies with an All profile, POSTed to the actual authenticated loopback runner at port 8668, ran the three Chromium tests, parsed real reports and rendered the completion fields. Run ID `ee4b3854-2c5d-4245-a079-c200382629b3`: PASS, exit 0, 3/3 passed, 0 failed, skipped or flaky. JSON, HTML and JUnit files existed. Browser-suite duration 5,214 ms; full HTTP run approximately 7 seconds.
- n8n JSON import and interactive Form execution were **not** run in an actual n8n instance here. The supplied workflow is based on the existing working PerfRift five-node workflow; configure the Header Auth credential and use the local UI to verify it on your machine.
- Public live-site smoke was deliberately not executed. Physical Mac/Windows and bundled Chromium remain to be checked by the user.

The tests and workflow remain independent of k6 performance execution. No paid service, external deployment or real order/payment was performed.
