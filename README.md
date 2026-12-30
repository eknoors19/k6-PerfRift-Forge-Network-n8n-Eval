# PerfRift | k6 Forge, Network, n8n & Eval

**PerfRift Forge** (script authoring), **PerfRift Network** (browser diagnostics), **n8n** (local test orchestration), and **PerfRift Judge** (optional qualitative evaluation).

**AI-assisted performance script authoring and migration for k6.** A personal, independent proof of concept with a runnable local demonstration. PerfRift Forge is a working brand name, not a registered trademark.

## Start here

| Capability | Where to go |
|---|---|
| Generate or migrate k6 scripts | [PerfRift Forge](#use-the-authoring-agent) |
| Map browser requests to transactions | [Script types and sample applications](#three-script-types) |
| Run self-service tests | [n8n orchestration](orchestration/n8n/README.md) |
| Evaluate AI-generated scripts | [PerfRift Agent Evaluation](evals/README.md) |
| Review explanations and hallucination risks | [PerfRift Judge](evals/judge/README.md) |
| Compare free model challengers | [Free chat provider agents and skills](evals/free-chat/README.md) |
| Run functional UI automation | [Playwright JavaScript + TypeScript and n8n](playwright/README.md) |

## What you get

- **perfrift-forge**: generates or migrates k6 JavaScript using authorized source material.
- **perfrift-judge**: optional advisory evaluator of Forge and Network outputs against the deterministic scorecard. It does not override execution results.
- **perfrift-network**: application-independent browser network specialist; analyzes transaction-associated requests, endpoint drift and regression evidence. Works with BlazeDemo, Sauce Demo and other authorized browser workflows.
- Browser performance and separate network-capture demo entry points, shared workflow, a synthetic local fixture, VS Code tasks and modular skills for Codex and Claude Code.
- No company systems, code, credentials or proprietary documentation. This project is not a hosted service or a deterministic converter.

## Quick start: your first local test

1. Install Git, Python 3, a current supported k6 release and compatible Chromium/Chrome. See [k6 installation](https://grafana.com/docs/k6/latest/set-up/install-k6/) and [browser setup](https://grafana.com/docs/k6/latest/using-k6-browser/). For this demo, k6 2.4 was used previously. On macOS, `brew install k6`; on Windows, use Chocolatey (`choco install k6`) or the official installation instructions. Verify with `k6 version` and `python --version`. Node.js is not required to execute k6 scripts.
2. Clone the private repository with your authorized GitHub account; open the root in VS Code.

```bash
git clone https://github.com/eknoors19/k6-PerfRift-Forge-Network-n8n-Eval.git
cd k6-PerfRift-Forge-Network-n8n-Eval
code .
```

3. If you want AI assistance, install and sign into either the Codex extension or Claude Code using your own approved account. Open the root so the agent instructions are loaded. k6 itself does not require an AI subscription.
4. In a separate terminal start the local demo fixture:

```bash
python test/testcases/blazedemo/fixtures/fixture-e2e.py
```

5. In the second terminal, run a single iteration before anything timed:

```bash
k6 run -e BASE_URL=http://127.0.0.1:8766 -e ITERATIONS=1 test/testcases/blazedemo/fixtures/local-browser.js
```

If k6 cannot find Chromium, set the environment variable `K6_BROWSER_EXECUTABLE_PATH` to the actual executable path (not a missing wrapper). If necessary set `K6_NO_USAGE_REPORT=true` in your shell. Inspect checks and the console's synthetic confirmation ID. Fix failure before load.

6. Run a one-user baseline and then a two-user comparison, sequentially. These exact commands work in PowerShell and Unix terminals:

```bash
k6 run -e BASE_URL=http://127.0.0.1:8766 -e RUN_MODE=duration -e VUS=1 --out json=reports/baseline-1-vu.json test/testcases/blazedemo/fixtures/local-browser.js
k6 run -e BASE_URL=http://127.0.0.1:8766 -e RUN_MODE=duration -e VUS=2 --out json=reports/comparison-2-vus.json test/testcases/blazedemo/fixtures/local-browser.js
```

Each run uses a five-minute constant-VU profile. For lightweight network discovery, run separately:

```bash
k6 run -e BASE_URL=http://127.0.0.1:8766 -e ITERATIONS=1 --out json=reports/network-discovery.json test/testcases/blazedemo/fixtures/local-network.js
```

You can also use VS Code's **Tasks: Run Task** and the matching fixture, baseline, comparison and network tasks. The fixture is not a real booking site; confirmation IDs are synthetic. Timed runs use the separate local fixture entry points, never the public website. Do not load test arbitrary public sites; this specific published test site supports the narrowly capped single-VU demo baseline.

7. Read the k6 console checks, threshold status, iteration count and timing summary. JSON exports are raw time-series observations; aggregate by named transaction and include counts, pass/fail, average, p50, p90 and p95 in seconds. Label incomplete iterations and fixture results. HTML reports, dashboards and cloud execution are optional future integrations, not included here.

## Performance basics

| Concept | Practical meaning |
|---|---|
| VUs and iterations | Each virtual user repeats a scenario; concurrency is not the same as request arrival rate. |
| Script lifecycle | Initialize imports and reusable data, use setup/teardown where appropriate, and run the VU function per iteration. |
| Checks vs thresholds | A check observes success/failure; a threshold defines a pass/fail criterion for the run. |
| Transactions | Named business actions, not individual HTTP requests. Use Trends for async browser timing and groups for synchronous protocol steps. |
| Latency percentiles | p50 is the median; p90/p95 represent slower portions of requests, and average alone can hide tail latency. |
| Throughput and errors | Review request rate, failed checks, error rate and generator utilization alongside latency. |
| Workload design | Smoke, baseline, load, stress, spike and soak testing serve different objectives. Size the workload from authorized evidence, not arbitrary guesses. |
| Comparability | Match target version, data, resources, scenario and workload; change one factor at a time and label limitations. |

## Three script types

| Type | When to use it | Approach |
|---|---|---|
| API/protocol | Backend throughput, load and capacity | HTTP directly; gRPC or WebSockets when supported. No browser overhead. |
| Browser | Real UI journeys, navigation and Web Vitals | Async `k6/browser` Chromium actions and meaningful transaction timing. |
| Mixed/network | UI-to-request diagnostics or carefully designed hybrid workloads | Separate UI performance from request capture; map underlying requests to transaction start, status and timing. Do not infer causation from proximity. |

## Eight input modes

| Mode | What to provide | Agent output |
|---|---|---|
| 1. Workflow description | Name, authorized target, steps, expected outcomes, test data, VUs/duration | Fresh browser or API script and run instructions. |
| 2. Story/test case | Sanitized story or test case and acceptance criteria; ID only if approved connector is available | Requirements-to-transaction mapping and script; excluded steps respected. |
| 3. Playwright | Authorized spec, page objects, configuration with secrets removed | Async k6 browser conversion, locator and validation mapping. |
| 4. LoadRunner web/HTTP | Sanitized VuGen project, runtime parameters and transaction definitions | Protocol script with page requests, cookies, forms and correlation. Browser-only actions flagged. |
| 5. LoadRunner API | Sanitized request code, token workflow and data definitions | k6 API script with dynamic correlation, configurable environments and checks. |
| 6. HAR | Sanitized network recording, expected flow and in-scope hosts | HTTP sequence, dependencies, request filters, checks and dynamic parameters; no credential replay. HAR cannot establish UI selectors. |
| 7. JMeter | Sanitized JMX, CSV schema, workload and plugin details | Mapped k6 scenarios, samplers, assertions, extractors and pacing; unsupported elements reported. |
| 8. API spec/request examples | OpenAPI, authorized cURL or request/response examples | Protocol script with expected outcomes and approved synthetic test data. |

These are instructions for an AI-assisted authoring workflow. The included demo scripts have undergone manual smoke validation; each new input must be verified. No issue-tracker integration, importer, CI pipeline or paid execution service is preconfigured.

## Use the authoring agent

Open the repository in a supported, signed-in Codex or Claude Code session. Ask to use **perfrift-forge**, select an input mode, and give authorized material. It identifies requirements, picks the appropriate script type and skills, produces a JavaScript file and mapping, reviews safety, and provides commands. Review the generated script, then validate it on an approved local/test environment before enabling a larger workload.

### Example prompts

- Workflow: “Use perfrift-forge to author a browser script for a local catalog-search journey. Capture T00 end-to-end and T01 launch, T02 search, T03 result details; one VU smoke. Use only the fixture.”
- Story: “Use perfrift-forge to convert the attached sanitized test case into a browser journey. Respect excluded steps and identify any missing selectors.”
- Playwright: “Convert my authorized sample.spec.js and page objects into k6 browser. Map waits, tabs, checks and transactions; flag unsupported APIs.”
- LoadRunner web: “Convert the supplied sanitized web/HTTP script to k6 HTTP. Preserve transaction names, pacing, dynamic form values and cookie behavior.”
- LoadRunner API: “Convert the supplied API script. Extract auth via an approved runtime mechanism, parameterize environments and document correlation.”
- HAR: “Convert my sanitized HAR into k6 HTTP. Include only allowlisted hosts, correlate dynamic identifiers and omit unrelated resource traffic.”
- JMeter: “Migrate my sample JMX; preserve arrival/concurrency intent, assertions, extractors and pacing; list unsupported plugins.”
- API: “Author k6 HTTP checks from this supplied OpenAPI operation and test-data schema. Never store secrets; smoke on my approved fixture.”
- Network: “Use perfrift-network to review the current local browser flow and identify transaction-associated network requests. Distinguish measured timings from approximations.”

## Folder structure

```text
k6-PerfRift-Forge-Network-n8n-Eval/
├── .codex/
│   ├── agents/
│   └── skills/
├── .claude/
│   ├── agents/
│   └── skills/
├── .agents/skills/          Codex discovery links
├── .vscode/tasks.json
├── test/testcases/
│   ├── README.md
│   ├── shared/transaction-summary.js
│   ├── blazedemo/
│   │   ├── README.md
│   │   ├── browser/blazedemo-browser.js
│   │   ├── network/ (entry point and network-report.mjs)
│   │   ├── shared/flow.js
│   │   ├── api/README.md
│   │   ├── http/README.md
│   │   ├── fixtures/
│   │   └── config/run-profiles.json
│   ├── restful-booker/
│   │   ├── README.md
│   │   └── api/restful-booker-api.js
│   └── sauce-demo/
│       ├── README.md
│       ├── browser/saucedemo-browser.js
│       └── network/ (saucedemo-network.js and network-report.mjs)
├── evals/                  Independent agent evaluation and judge rubric
│   └── free-chat/          DeepSeek, Qwen, Kimi Instant and conditional GLM prompt packs
├── orchestration/n8n/      Local smoke workflow and runner
├── reports/
├── .gitignore
├── AGENTS.md
├── CLAUDE.md
└── README.md
```

Skills in both assistant folders:
- `k6-api-protocol-authoring`
- `k6-browser-authoring`
- `k6-browser-locators`
- `k6-ci-runner`
- `k6-har-conversion`
- `k6-jmeter-conversion`
- `k6-linting`
- `k6-loadrunner-conversion`
- `k6-network-intelligence`
- `k6-playwright-conversion`
- `k6-reporting-observability`
- `k6-security-hardening`
- `k6-story-to-script`

The .agents/skills compatibility symlinks point to the canonical Codex skills; they are not a third implementation. Windows clones that cannot materialize symlinks can use the canonical .codex/skills paths through explicit agent guidance. See [Codex skills](https://developers.openai.com/codex/skills) and [custom agents](https://developers.openai.com/codex/multi-agent).

## Naming and output conventions

For each new application create a dedicated directory under `test/testcases/` with relevant `browser/`, `api/`, `http/`, `network/`, `shared/`, `config/` and `fixtures/` subdirectories as needed. Use `test/testcases/<application>/<type>/` and descriptive JavaScript filenames such as `catalogBrowser.test.js` or `catalogApi.test.js`. Keep synthetic data and safe run profiles separate. Use upper snake case for environment variables. Use ordered `<App>_T00_Launch_to_Close`, `<App>_T01_...` labels; keep unique IDs out of metric tags. For the existing demonstration, T00 measures actual wall-clock elapsed including browser lifecycle, and the sum of T01–T07 is a separate measure. The existing demo uses Launch URL, Select Cities, Find Flights, Choose Flight, Enter Passenger Details, Enter Card Details and Purchase Flight.

## Validation and security

Use authorized sanitized inputs; never commit real credentials, tokens, HAR secrets, private test data, real payment details or private endpoints. Store secrets in an approved runtime store. Enforce the target allowlist and avoid public load. Verify source-to-target mappings, smoke checks, thresholds, conditional paths and cleanup. Keep browser baseline free of custom capture; measure capture overhead on identical approved workloads before using it routinely.

## Effort saved and ROI

Measure manual and assisted authoring independently on an equivalent sanitized workflow. Record time for source review, scripting, locator work, correlation, debugging, validation, reporting, and subsequent maintenance. Calculate **time saved = manual time − assisted time**; percentage saved = time saved ÷ manual time. Include model/runner cost and rework. No measured commercial ROI is claimed for this project.

## Current validation and limitations

The initial local fixture smoke passed with unique synthetic confirmation IDs; its earlier cloud timed logs were not retained. Subsequent manual Windows PC validation reported 13 completed iterations and 104/104 checks on a five-minute, one-VU BlazeDemo baseline; a browser shutdown error was observed and final exit status was not confirmed. Restful Booker API and Sauce Demo browser/network smoke tests were also reported as passing. These are demo observations, not production workload or capacity claims. The private GitHub repository contains source and configuration; it does not run paid CI automatically. Future work includes repeatable migration fixtures, verified baseline/comparison results, API drift comparison, reporting and optional approved CI/observability integration.

### Actual BlazeDemo URL
The main browser and network scripts target **https://blazedemo.com** only. They accept one smoke iteration or a controlled one-VU, five-minute baseline, with 15 seconds of pacing, and do not accept localhost or multi-user public load. For one iteration:

```bash
k6 run -e ITERATIONS=1 test/testcases/blazedemo/browser/blazedemo-browser.js
```

For local timed validation, use the explicitly separate fixture-only scripts in `test/testcases/blazedemo/fixtures/`; these are synthetic and not live-site results.

**Optional controlled live baseline** (after successful smoke; one VU, 5 minutes, fail-fast, 15-second inter-iteration pacing). BlazeMeter documents BlazeDemo as a sample testing target. No larger public workload is enabled.

```bash
k6 run -e RUN_MODE=duration -e VUS=1 --out json=reports/live-baseline-1-vu.json test/testcases/blazedemo/browser/blazedemo-browser.js
```

### Additional sample applications

- [Restful Booker API](test/testcases/restful-booker/README.md): four HTTP requests (authenticate, create, retrieve, update), correlated token and booking ID, individual response timings and transaction outcome summary.
- [Sauce Demo browser and network](test/testcases/sauce-demo/README.md): login-to-checkout UI smoke test and a separate network capture entry point, consolidated endpoint table and CSV export.

Both public sample sites are smoke-only (one VU, one iteration); follow the application READMEs for exact commands and use a dedicated authorized environment for sustained load testing. The newly added scripts use the same transaction table columns as BlazeDemo and preserve the existing BlazeDemo implementation.

## Optional n8n orchestration (learning starter)

The authoring and network agents remain independent of orchestration; the evaluation runner and optional Judge are separate. Use the [local n8n Community Edition setup guide](orchestration/n8n/README.md) to import an application-selection form, validate an allowlisted smoke profile, trigger the existing k6 runner and inspect its checks, exit code, network counts and artifact paths. No paid n8n subscription, scheduled public load, external database or automatic agent invocation is required. On December 25, 2026, the local n8n workflow was user-verified on Windows with n8n 2.50.20 and k6 2.4.0: Restful Booker API (10/10 checks), Sauce Demo browser (7/7 checks), and Sauce Demo network (23 observed requests, 21 pass and 2 fail; journey PASS, CSV and JSON generated). The two request failures remain separate from the passing journey. Slack, shared hosting and enterprise integrations are future work.

## Agent evaluation (new)

- **Author:** PerfRift Forge generates the k6 script; PerfRift Network generates or reviews network capture.
- **Expected result:** An independently maintained, human-reviewed oracle describes required transactions and exact synthetic request mapping.
- **Execution:** Python evaluation runner starts an isolated local fixture, executes the reviewed candidate via k6 and independently verifies real server-side evidence, metrics and console output.
- **Judge:** PerfRift Judge is optional; it reviews qualitative reasoning and unsupported claims without changing the deterministic result.
- **Starter cases:** Forge and Network for synthetic BlazeDemo, with positive/negative tests. No automatic paid agent calls or new live-site load.

From repo root, run:

```powershell
python -m unittest discover -s evals -p "test_*.py" -v
python evals/evaluate.py forge --reference
python evals/evaluate.py network --reference
```

Reference checks calibrate the evaluator; they are not evaluations of generated outputs. Follow the [step-by-step evaluation guide](evals/README.md) to submit a newly generated script and inspect the scorecard. Actual browser execution depends on your local browser-capable environment.

### Free chat challengers — no paid integration

For personal synthetic evaluations, the [free model workflow](evals/free-chat/README.md) includes reusable provider-specific Forge, Network and Judge instructions and skills for DeepSeek, Qwen, Kimi Instant and conditional free GLM chat. Generate a blind prompt offline using `python evals/free_chat.py --provider deepseek --role forge`, paste it manually into the provider's free chat and evaluate the reviewed standalone JS locally. No paid API, account, model download or native chat auto-discovery is assumed. Record the actual model/mode and use only a no-charge allowance. Existing Codex and Claude workflows remain unchanged.

## Playwright functional QA + n8n (new)

The optional [Playwright module](playwright/README.md) adds TypeScript BlazeDemo and JavaScript Sauce Demo UI tests, page objects, assertions, synthetic local fixtures, HTML/JSON/JUnit reports and a separate n8n self-service workflow. It maps the existing k6 T01–T07 business actions but tests correctness rather than load. Its loopback runner on port 8668 is separate from k6's port 8667; all n8n executions are fixture-only. No existing k6, Forge, Network, Eval or Judge entry points are changed.

From the repository root:

```bash
cd playwright
npm ci
npx playwright install chromium
npm test
```

Follow the module README to import the Playwright workflow and connect the runner. Manual public-site smoke is optional and limited to the original authorized training targets; no public load or recurring runs.
