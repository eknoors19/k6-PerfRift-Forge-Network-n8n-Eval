# PerfRift Forge — n8n orchestration (local learning)

This starter integrates the free, self-hosted n8n Community Edition with existing PerfRift k6 scripts. It does not make n8n a third agent, replace k6, install infrastructure in a company environment, or schedule tests automatically.

## Architecture

Browser form → validated smoke profile → authenticated loopback HTTP request → local Node runner → existing k6 or network-report entry point → run ID / exit code / checks / artifacts → completion screen. PerfRift Forge and PerfRift Network remain the two independent authoring/diagnostic agents. This workflow does not invoke either agent automatically.

## Prerequisites and local installation

Use an approved personal or development Windows PC with k6, Chromium, Node.js 22 or 24 LTS and npm available. Node 20.19+ is the minimum for the npm-hosted n8n 2.x line; Node 20.12.x does not meet it. See [official npm installation](https://docs.n8n.io/hosting/installation/npm/) and [self-hosting](https://docs.n8n.io/hosting/). The free Community Edition needs no n8n Cloud subscription. Docker-based setup is an alternative for newer n8n versions; this tutorial is deliberately same-host, not Docker or remote.

### Terminal 1 — Start n8n (from any folder)

```powershell
node --version
$env:N8N_LISTEN_ADDRESS='127.0.0.1'
npx n8n
```

If prompted, confirm installing the official package. Open http://127.0.0.1:5678 on the same computer; create your local owner account and choose your own password. Keep this terminal open. Never commit account credentials. Do not expose the service through a public tunnel or publish the form while learning.

### Terminal 2 — Start the PerfRift local runner (repository root)

```powershell
git pull
$env:PERFRIFT_RUNNER_TOKEN=[Guid]::NewGuid().ToString('N')
$env:BOOKER_USER='admin'
$env:BOOKER_PASSWORD='password123'
$env:SAUCE_USER='standard_user'
$env:SAUCE_PASSWORD='secret_sauce'
Write-Host $env:PERFRIFT_RUNNER_TOKEN
node orchestration/n8n/runner.mjs
```

Those are publicly documented demo-site login values. The random runner token is a local secret; copy it privately from this terminal to the n8n credential, never add it to GitHub or send it in chat. Keep the runner terminal open. The service listens only at **127.0.0.1:8667** and rejects unauthorized, unknown and concurrent runs. It accepts no arbitrary command, URL, VU count, duration or credential input. No external database, paid service, Docker socket, or Execute Command node is needed.

To verify the runner without starting any test, from a third terminal open http://127.0.0.1:8667/health or run `Invoke-RestMethod http://127.0.0.1:8667/health`. Expect a ready status.

### Import and configure the workflow

1. In n8n create a workflow, choose the overflow menu → Import from File, and select `orchestration/n8n/workflows/perfrift-smoke.json`.
2. Open **Run existing k6 script** (HTTP Request node). Select the generic credential type **Header Auth** and create a new credential named **PerfRift Local Runner**. Header name: `X-PerfRift-Token`. Value: the random runner token from Terminal 2. Save it and select it in the node.
3. In **Choose smoke test**, verify “Respond When” is set to **Workflow Finishes**. Keep the workflow inactive/unpublished. Click **Execute Workflow** to open the Form Trigger's Test URL. The local-only form does not require a second account; for production, require authenticated access and a separate authorized runner.
4. Select Application, Test Type and Profile=Smoke. Valid combinations:

| Application | Test type |
|---|---|
| BlazeDemo | Browser, Network |
| Restful Booker | API |
| Sauce Demo | Browser, Network |

The workflow and runner independently check the combination. Invalid combinations are rejected rather than executing. Submit one test only, then wait. No timed profile or multi-VU workload against a shared public demo is enabled.

5. Review the completion screen and the n8n **Executions** detail. The runner's status is independent of whether n8n successfully called it. PASS requires a zero k6 exit code, all checks passed, one completed journey and required reports. FAIL means a failed process or journey; INCOMPLETE indicates missing evidence; RUNNER_ERROR means launch or termination failed. A third-party network failure is counted separately and does not automatically invalidate an otherwise passing journey.

## Nodes and outputs

- **Choose smoke test**: n8n Form Trigger; collects three dropdown values.
- **Validate approved profile**: Code node; maps only approved input combinations.
- **Run existing k6 script**: HTTP Request; starts the existing local entry point via authenticated loopback. Network mode uses its existing Node CSV reporter. The runner serializes tests; a blocked job remains busy rather than launching another test.
- **Read test result**: Code node; presents fields for run ID, UTC start/end, exit status, check counts, completed journey, optionally network counts, and artifact paths.
- **Show result**: Form Ending node; displays the application-level status and evidence. If the form ends too early, inspect the Form Trigger's Respond When setting and the final node output.

Artifacts: each orchestration run saves `reports/n8n/<runId>/summary.json` and local `console.log`. Browser/API smoke runs save raw standard k6 JSON alongside them. Network runs use the existing timestamped CSV and raw JSON outputs in `reports/`, referenced by the same run summary. Query strings are redacted according to the application script; use demo data only. Do not commit raw reports.

## Learning next steps

First verify a single manual smoke run and inspect each node's input/output. Then add private-environment scheduling, a fixed CI/runner API, SQL Server run metadata and Power BI import, and approved alerts. Do not enable repeated scheduling of public demos. Keep credentials and infrastructure access out of versioned workflow exports. If an HTTP call times out, check the runner terminal and health endpoint before trying again. Close both terminal sessions to stop the local services.

References: [n8n Form Trigger](https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-base.formtrigger/), [HTTP Request](https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-base.httprequest/), [Form Ending](https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-base.form/).
