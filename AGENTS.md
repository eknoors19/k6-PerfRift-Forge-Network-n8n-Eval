# PerfRift Forge — independent k6 authoring and demo guidance

## Scope
This repository is an independent k6 authoring and network intelligence proof of concept. BlazeDemo is a separate example, not the product name. Do not copy confidential client code, credentials, or real payment data. Keep both Codex and Claude compatible; do not add GitHub Copilot configuration.

## Scripts and rules
- `test/testcases/blazedemo/browser/blazedemo-browser.js`: baseline/performance script without custom network listeners.
- `test/testcases/blazedemo/network/blazedemo-network.js`: network-discovery/diagnostic script. Keep the two user journeys and transaction names identical.
- `test/testcases/blazedemo/fixtures/fixture-e2e.py`: optional local mock site. Use approved local fixtures for sustained testing; never use real payments.
- `reports/`: tests and generated artifacts. Label local fixture results explicitly.
- Ordered transactions: BlazeDemo_T00_Launch_to_Close, T01_Launch_URL, T02_Select_Cities, T03_Find_Flights, T04_Choose_Flight, T05_Enter_Passenger_Details, T06_Enter_Card_Details, T07_Purchase_Flight (all prefixed BlazeDemo_). T00 measures complete wall-clock workflow and excludes final think time; record child sum separately.
- Use async k6 Browser APIs, meaningful UI readiness, and deterministic checks. Capture selected flight number and final confirmation ID dynamically; log them distinctly, without using high-cardinality IDs as metric tags.
- In discovery mode, capture method, normalized endpoint, type, status, duration and request-start transaction association. Distinguish native timings from approximations, and background/concurrent calls from verified causation. Never collect raw payloads, secrets, or full card data.
- Baseline 1 VU / 5m then comparison 2 VUs / 5m against same authorized fixture; do not run concurrently. Report Avg, p50, p90, p95 in seconds, then Count, Pass and Fail. Verify unique IDs and threshold/exit/check results.
- Before integrating into any application, review its existing repo and instructions within approved access, preserve conventions, and test a small allowlisted nonproduction journey first.

## How to validate
Use the README and .vscode tasks. Start the fixture separately. Run one smoke iteration before a timed test. Use genuine metrics and explicitly state any unverified result.

## Modular AI skills
Codex skills are authored under .codex/skills/. The .agents/skills/ entries are compatibility symlinks for native Codex discovery, not separate implementations. If a platform checks out symlinks as text, read the corresponding .codex/skills/<skill>/SKILL.md directly. Claude uses .claude/skills/. Select only the skill relevant to the task; keep matching workflows aligned. The CI runner and LoadRunner conversion skills are guidance, not claims that those integrations exist.

## New authoring tasks
Use perfrift-forge for new scripts and migrations; use perfrift-network for application-independent browser-network diagnostics. Accept only authorized sanitized materials; no external issue tracker access without a configured and approved connection. Store newly authored workflows under test/testcases/<application>/<type>/; use the application-specific demo paths. Apply named, stable transactions, configurable approved targets, validation and documented limitations. Use input-specific skills when appropriate. Never assume a generated script is runnable until validated.

## Public URL and separate fixture
The main browser and network entry points use https://blazedemo.com only, for smoke testing and a controlled one-VU five-minute baseline. Do not pass localhost or enable multi-user public load. Optional local fixture-only entry points under test/testcases/blazedemo/fixtures/ retain the synthetic timed workflow; treat them as separate from live-site scripts.

## Additional application suites
- Restful Booker: API-only smoke under `test/testcases/restful-booker/api/`; the four requests have individual metrics and checks.
- Sauce Demo: browser smoke and separate network capture/CSV runner under `test/testcases/sauce-demo/`. Use the application README for its approved one-VU, one-iteration profile.
- `perfrift-network` is shared guidance for all browser applications; retain application-specific script filenames and transaction labels.

## Independent agent evaluation
- Read [evals/README.md](evals/README.md) for the isolated BlazeDemo starter. Use the case prompt and appropriate agent only for candidate generation; for blind tests do not give the author the reference implementation, expected files or evaluator.
- Do not alter acceptance criteria, expected results, fixtures or reports to make a candidate pass. Save candidate scripts under evals/submissions/ only, and run them only after a human review in a safe isolated environment with outbound traffic blocked.
- Use perfrift-judge for optional read-only semantic review after deterministic evaluation. It must not override PASS, FAIL or BLOCKED or invent execution evidence. Keep judge review separate from automated scores.
