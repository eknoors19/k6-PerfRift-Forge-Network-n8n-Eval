# BlazeDemo network intelligence: BlazeDemo POC
A portable standalone demo scaffold for eventual integration with k6-browser-BlazeDemo. This is not a modification of the company repo. The original 3-iteration local smoke passed; the cloud workspace reset during longer runs, so old logs are unavailable. Re-run to produce final metrics. The public BlazeDemo website was accessible through ordinary HTTP, but Chromium network requests returned ERR_EMPTY_RESPONSE. No public load or real purchase was performed.
- Normal: scripts/blazedemo-browser.js
- Network: scripts/blazedemo-network.js
- Shared flow: scripts/flow.js
- Local simulated website: fixtures/fixture-e2e.py
- Agent instructions: AGENTS.md, CLAUDE.md; assistant-specific agents and skills live in .codex/ and .claude/.
- Start fixture with python fixtures/fixture-e2e.py; use k6 2.4 and Chromium with K6_BROWSER_EXECUTABLE_PATH where needed.
- Once k6 is available, use VS Code tasks or set BASE_URL=http://127.0.0.1:8766 RUN_MODE=duration VUS=1 then run k6 run --out json=reports/baseline-1vu.json scripts/blazedemo-browser.js. Repeat with VUS=2 for comparison; network script runs separately (RUN_MODE=duration VUS=2 or one discovery iteration). These commands run ONLY the fixture. Dummy card number is not a real payment instrument. IDs generated in local fixture are synthetic and cannot prove public site uniqueness.

## AI coding assistants

| Assistant | Repository instructions | Custom agent | Reusable skill |
|---|---|---|---|
| Codex | `AGENTS.md` | `.codex/agents/blazedemo-network.toml` | `.codex/skills/` |
| Claude Code | `CLAUDE.md` | `.claude/agents/blazedemo-network.md` | `.claude/skills/` |

Open the cloned repository in VS Code with the Codex extension installed and signed in. In a Codex session, ask: "Use the blazedemo-network custom agent to review the browser network capture." The agent configuration is project-scoped; it inherits the parent session's model and permissions. The repository does not install the Codex or Claude extensions or authenticate your accounts.

See [OpenAI's custom-agent documentation](https://developers.openai.com/codex/multi-agent).

### Skills in each assistant folder
- `k6-browser-authoring`: Create or modify k6 browser journeys and named transactions.
- `k6-browser-locators`: Select and troubleshoot stable browser locators and navigation waits.
- `k6-ci-runner`: Plan repeatable local or CI k6 execution and artifact collection.
- `k6-linting`: Review JavaScript and k6 compatibility before execution.
- `k6-loadrunner-conversion`: Guide future conversion of supplied LoadRunner scripts into k6 equivalents.
- `k6-reporting-observability`: Analyze verified performance metrics, reports and telemetry correlation.
- `k6-security-hardening`: Review test data, test targets, metrics and logs for security and privacy.
- `k6-network-intelligence`: Instrument browser transactions to discover underlying requests, endpoint drift, and performance evidence.

The .agents/skills/ directory contains only symlinks into .codex/skills/ for [native Codex skill discovery](https://developers.openai.com/codex/skills). No standalone skill implementation lives there. On Windows configurations that do not materialize symlinks, the Codex custom agent explicitly reads the canonical .codex/skills files. Restart Codex after updating the checkout if necessary. The CI runner and LoadRunner conversion skills provide guidance; no CI pipeline or importer is yet implemented. No tests were run as part of this documentation/configuration change.

### Independent authoring agent: K6 ScriptCraft

Both assistants provide a second custom agent, `k6-scriptcraft`:

- Codex: `.codex/agents/k6-scriptcraft.toml`
- Claude: `.claude/agents/k6-scriptcraft.md`

ScriptCraft authors k6 browser and HTTP/API scripts from a described workflow or supplied HAR, Playwright, JMeter, LoadRunner, or API request examples. It helps with transaction design, dynamic correlation, parameterization, checks and safe workload profiles. Source-specific conversion is AI-assisted and must be validated; there is no standalone automatic importer. No company system or agent is required.

Example: “Use the k6-scriptcraft custom agent to create a k6 browser script for a Paris-to-London BlazeDemo journey. Preserve ordered transaction names and validate on the local fixture.” For request-to-transaction capture and drift diagnostics, ask for the separate `blazedemo-network` specialist.
