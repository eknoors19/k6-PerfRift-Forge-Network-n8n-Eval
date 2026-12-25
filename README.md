# BlazeDemo network intelligence: BlazeDemo POC
A portable standalone demo scaffold for eventual integration with k6-browser-BlazeDemo. This is not a modification of the company repo. The original 3-iteration local smoke passed; the cloud workspace reset during longer runs, so old logs are unavailable. Re-run to produce final metrics. The public BlazeDemo website was accessible through ordinary HTTP, but Chromium network requests returned ERR_EMPTY_RESPONSE. No public load or real purchase was performed.
- Normal: scripts/blazedemo-browser.js
- Network: scripts/blazedemo-network.js
- Shared flow: scripts/flow.js
- Local simulated website: fixtures/fixture-e2e.py
- Agent instructions: AGENTS.md, CLAUDE.md, .claude/agents/blazedemo-network.md and .agents/skills/blazedemo-network-intelligence/SKILL.md.
- Start fixture with python fixtures/fixture-e2e.py; use k6 2.4 and Chromium with K6_BROWSER_EXECUTABLE_PATH where needed.
- Once k6 is available, use VS Code tasks or set BASE_URL=http://127.0.0.1:8766 RUN_MODE=duration VUS=1 then run k6 run --out json=reports/baseline-1vu.json scripts/blazedemo-browser.js. Repeat with VUS=2 for comparison; network script runs separately (RUN_MODE=duration VUS=2 or one discovery iteration). These commands run ONLY the fixture. Dummy card number is not a real payment instrument. IDs generated in local fixture are synthetic and cannot prove public site uniqueness.

## AI coding assistants

| Assistant | Repository instructions | Custom agent | Reusable skill |
|---|---|---|---|
| Codex | `AGENTS.md` | `.codex/agents/blazedemo-network.toml` | `.agents/skills/blazedemo-network-intelligence/SKILL.md` |
| Claude Code | `CLAUDE.md` | `.claude/agents/blazedemo-network.md` | Shared project guidance |

Open the cloned repository in VS Code with the Codex extension installed and signed in. In a Codex session, ask: "Use the blazedemo-network custom agent to review the browser network capture." The agent configuration is project-scoped; it inherits the parent session's model and permissions. The repository does not install the Codex or Claude extensions or authenticate your accounts.

See [OpenAI's custom-agent documentation](https://developers.openai.com/codex/multi-agent).
