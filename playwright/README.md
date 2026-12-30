# PerfRift Playwright UI automation + n8n

Separate functional automation module in the same private PerfRift repository. It complements k6 performance tests; no k6 scripts, agents, evaluation cases, or existing n8n workflow are replaced.

## Architecture

```text
Playwright TypeScript / JavaScript specs --> Page objects --> Chromium
                                        --> Local synthetic UI fixtures
                                        --> JSON + HTML + JUnit + failure artifacts

n8n form --> Approved fixture profile --> Authenticated loopback runner
         --> Playwright tests --> Verified counts / report paths --> Completion form
```

## Test case mapping

| Spec | Language | Case | Corresponding k6 journey |
|---|---|---|---|
| tests/blazedemo.spec.ts | TypeScript | Paris → London search, select flight, fill synthetic passenger/card data, verify dynamic confirmation ID | BlazeDemo T01–T07 |
| tests/sauce-demo.spec.js | JavaScript | Login, choose Sauce Labs Backpack, cart, checkout info, confirm order | Sauce Demo T01–T07 |
| tests/sauce-demo.spec.js | JavaScript | Invalid login rejected with alert | Additional local-only negative case |

Steps are labeled T01–T07 in the test reports for easy comparison with existing scripts. Playwright assertions verify functional outcomes; durations in its reports are not performance benchmark results or k6 Trend metrics. Local fixture results are synthetic, not evidence of real public site or production behavior. Each test uses a clean browser context.

## Quickstart (Windows / Mac)

Prerequisite: Node 22+ and npm; no AI API or paid n8n cloud plan. From the existing cloned repository root:

```bash
git pull
cd playwright
npm ci
npx playwright install chromium
npm test
```

On Linux, install compatible system browser dependencies if Playwright reports missing libraries (official guide: https://playwright.dev/docs/browsers). If using a pre-installed compatible Chromium for debugging, set PW_CHROMIUM_EXECUTABLE to its full executable path; bundled Chromium is preferred.

Run either language individually:

```bash
npm run test:blazedemo
npm run test:sauce
npm run test:runner
npx tsc --noEmit
npm run report
```

By default the local fixture starts automatically at 127.0.0.1:8768, then stops at run end. No external sites are contacted. The JavaScript spec has two tests (one positive, one negative), TypeScript spec one. Expected local result: 3 passed, zero failed, flaky or skipped.

- JSON: reports/latest/results.json
- HTML: reports/latest/html/index.html (use npm run report to serve it locally)
- JUnit XML: reports/latest/junit.xml
- Screenshots and Playwright traces on failures only: reports/latest/artifacts/

All reports are local/ignored in Git, so credentials or sensitive test evidence cannot accidentally enter a normal commit. Never use real card data, company credentials or private application URLs in this learning project.

### Optional public-demo smoke (manual only)

Run one positive journey against the appropriate approved training site, never repetition/load. The runner and n8n do not expose a public target. The user must review authorization for each site. Live page drift can cause failures; report separately from fixture results:

```bash
npm run test:public -- blazedemo
# Set documented authorized public demo SAUCE_USER and SAUCE_PASSWORD in your shell first.
npm run test:public -- sauce
```

The public target is fixed by code, no arbitrary URL. Public demo credentials only; do not use workplace secrets. No tests against public sites were needed for local verification.

## n8n self-service workflow

Existing k6 n8n runner uses port 8667. Playwright uses port **8668**, leaving the k6 runner and workflow unchanged.

### 1 — Start local n8n Community Edition

PowerShell:
```powershell
$env:N8N_LISTEN_ADDRESS='127.0.0.1'
npx n8n@2.50.20
```

Mac/Linux:
```bash
N8N_LISTEN_ADDRESS=127.0.0.1 npx n8n@2.50.20
```

Use the existing local n8n instance if already running. Open http://127.0.0.1:5678. Keep local-only; do not publish forms or expose through a tunnel.

### 2 — Open a new terminal in playwright/

PowerShell:
```powershell
$env:PW_RUNNER_TOKEN=[Guid]::NewGuid().ToString('N')
Write-Host $env:PW_RUNNER_TOKEN
npm run runner
```

Mac/Linux:
```bash
export PW_RUNNER_TOKEN="$(node -e "console.log(require('node:crypto').randomBytes(24).toString('hex'))")"
printf '%s\n' "$PW_RUNNER_TOKEN"
npm run runner
```

Copy the token privately; do not commit, share or paste it into chat. Runner health: http://127.0.0.1:8668/health. It accepts only profile identifiers (blazedemo-smoke, sauce-smoke or all-smoke). Unknown parameters, arbitrary commands/URLs, missing authentication and concurrent executions are rejected. The runner forces fixture target, one worker, one run, zero retries. Current code is a local learning tool, not an enterprise service.

### 3 — Import workflow

In n8n choose Import from File → playwright/orchestration/n8n/playwright-smoke.json.
- In **Run Playwright**, select Generic Credential Type → Header Auth.
- Create/select credential named **PerfRift Playwright Runner**. Header: X-Playwright-Token; value: the random token from terminal 2.
- Confirm the static loopback URL http://127.0.0.1:8668/run and no external target.
- Keep inactive/unpublished. Execute Workflow, then open the form Test URL, choose BlazeDemo, Sauce Demo or All and submit once.
- Wait for completion. A valid completed test run reports PASS only if the process exited zero, the expected number passed, no failed, skipped or flaky tests, and all required reports exist. n8n transport success is not equivalent to test success.

### 4 — Read the report

The final form shows target, application, run ID, exit code, test counts and report paths relative to playwright/. Check reports/n8n/<runId>/summary.json, results.json, html/index.html, junit.xml and console.log. To open a run's HTML:

```bash
npx playwright show-report reports/n8n/<runId>/html
```

Use your real run ID, without angle brackets. Reports are local. For automation with Slack/Jira or a shared team, use an approved authenticated service and publish access-controlled artifact links (not local filesystem paths); no notification or defect workflow is enabled now.

### What the five nodes do

1. Choose Playwright smoke — local manual form.
2. Validate fixture profile — exact allowlist.
3. Run Playwright — header-auth POST to a fixed loopback runner.
4. Read Playwright result — reads authoritative test counts/status/report evidence.
5. Show Playwright result — presents the overall outcome.

No external trigger, automatic schedule, AI agent invocation, public-site load, arbitrary command node or paid service is configured. For hosted or Docker n8n, loopback refers to that host/container, so this workflow intentionally supports same-host n8n only.

## Verification

See [actual verification results](VERIFICATION.md), including the real JS/TS browser suite and runner HTTP contract test. Interactive n8n import/form execution still needs local confirmation.

## Maintenance

Page objects isolate selectors from test intent. Add tests under tests/, pages under pages/, and update the runner's fixed expected count/allowlist deliberately. Keep the synthetic fixture independent of expected test assertions. Use Playwright test traces to diagnose failed steps; do not weaken assertions or invent passes. To compare root-cause and performance evidence, use existing k6 transactions as a separate supervised test.

Official references: [Playwright Test](https://playwright.dev/docs/intro), [reporters](https://playwright.dev/docs/test-reporters), [n8n Form Trigger](https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-base.formtrigger/), [HTTP Request](https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-base.httprequest/).
