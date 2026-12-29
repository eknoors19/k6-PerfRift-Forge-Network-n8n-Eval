# PerfRift Agent Evaluation

An independent local test harness for **PerfRift Forge** (code generation) and **PerfRift Network** (network attribution), with an optional third agent, **PerfRift Judge**. This starter contains exactly two BlazeDemo cases. It does not certify every possible input mode or prove that an agent never hallucinates.

## 1. Workflow

1. Choose a case in `cases/forge/` or `cases/network/`.
2. Give the agent only the relevant prompt and its usual instructions/skills. In a separate scratch repo, withhold the reference scripts, evaluator and expected results. Freeze its standalone generated JS. Do not let the evaluated agent read or edit the oracle.
3. Save the reviewed generated script in `evals/submissions/`, which is ignored by Git.
4. The evaluator starts a synthetic loopback fixture with a server-side request/confirmation audit, launches k6 for one iteration, collects raw metrics and console output, then shuts down the fixture.
5. An independent validator compares the actual metrics, checks, journey, dynamic ID, transaction labels and (for Network) each captured method/path/status/group against the expected results. A missing artifact or failed check cannot pass.
6. Open the JSON scorecard in `evals/reports/`. Optionally ask PerfRift Judge to review the explanation, uncertainty and hallucination risks using that evidence.

## 2. Folder layout

```text
evals/
  cases/
    forge/blazedemo.md
    network/blazedemo.md
  expected/blazedemo.json   # independently authored acceptance criteria
  fixtures/blazedemo.py     # local fixture and request/ID oracle
  evaluate.py                # runner + deterministic validators
  test_evaluate.py           # positive/negative controls and real fixture HTTP tests
  judge/README.md            # optional qualitative review rubric
  submissions/               # user-generated scripts, ignored
  reports/                   # raw evidence and scorecards, ignored
```

### Who owns the expected results?

A performance engineer owns and reviews the acceptance criteria. The starter was authored separately from candidate generation, using the existing synthetic fixture and agreed transaction names. It specifies the observable output, not a golden copy of JavaScript. The fixture generates the confirmation ID at runtime; the candidate must report the actual ID, not a fixed value. Review this oracle when the requirements change; do not change it to make a failed candidate pass.

| Transaction | Expected document request |
|---|---|
| T01 Launch URL | GET / |
| T03 Find Flights | POST /reserve.php |
| T04 Choose Flight | POST /purchase.php |
| T07 Purchase Flight | POST /confirmation.php |

All four are expected HTTP 200. The synthetic fixture has no fetch/XHR backend calls. T02, T05 and T06 are UI-only. A browser-generated GET /favicon.ico is optional noise and is excluded. Network timing must be finite/nonnegative and explicitly labeled measured or approximate; this starter does not validate timing accuracy against an injected delay.

## 3. Start here (Windows PowerShell or macOS/Linux)

Requirements: Python 3.10+, k6 2.4.0 (supports `--once`) and compatible Chromium. No pip dependencies or API key.

From the repository root:

```powershell
git pull
python -m unittest discover -s evals -p "test_*.py" -v
```

This checks the evaluator itself, including wrong group, extra requests, fake ID, missing POST, failing checks and a real HTTP fixture journey. It does **not** invoke an AI agent or browser.

Stop any existing local fixture occupying port 8766 before proceeding. n8n uses a different port and need not be stopped.

```powershell
python evals/evaluate.py forge --reference
python evals/evaluate.py network --reference
```

These use the existing local fixture scripts to calibrate the harness. Reference runs are **not agent evaluation results**. By default each case runs twice, once per fresh fixture; use `--trials 1` for debugging or `--trials 3` for a consistency check.

## 4. Evaluate an actual agent generation

1. Open a separate Codex or Claude session using the appropriate PerfRift agent. Keep only its instructions/skills and the case prompt in its working folder; do not provide the working reference scripts or expected answers. Ask for a standalone JS file and save it under `evals/submissions/`.
2. Review the generated source and imports. Only the isolated fixture may be targeted and synthetic data used. The harness is **not an untrusted-code sandbox**: run in a disposable environment with outbound network blocked and no secrets. The `--reviewed` flag records your review, not proof of safety.
3. Run the matching case, with your actual model and agent revision recorded:

```powershell
python evals/evaluate.py forge --script evals/submissions/forge-claude.js --reviewed --provider claude --model "<model>" --agent-revision "<git-sha>" --trials 3
python evals/evaluate.py network --script evals/submissions/network-codex.js --reviewed --provider codex --model "<model>" --agent-revision "<git-sha>" --trials 3
```

Repeat with the alternate provider for a fair comparison on the same case. No automatic AI provider call is made. Actual model generation may use your existing IDE account; review provider limits/costs.

### Free chat challengers

Use [the free chat provider guide](free-chat/README.md) for DeepSeek, Qwen, Kimi Instant and conditional GLM. From the repository root, `python evals/free_chat.py --list` shows verified access notes, and `python evals/free_chat.py --provider deepseek --role forge` builds a standalone synthetic prompt with the provider role and shared skills. Copy into a fresh free chat manually; freeze and review the resulting candidate before running the same evaluator. No free hosted API is implied. Never upload a whole repo, company data, the expected oracle or working reference implementation to candidate generation. Three separate fresh generations measure generation repeatability; repeated runs of one file measure runtime stability.

## 5. Scorecard

Each run creates a unique report folder with `scorecard.json`, separate trial logs, raw k6 JSONL, server audit and detailed checks. It records the candidate and oracle hashes, provider/model/revision, pass counts and failures. **PASS** means every required check passed on every trial; **FAIL** means at least one check failed; **BLOCKED** indicates a runner or fixture startup/timeout issue. The exit status is nonzero for failures and blockers. A browser launch failure is typically reported as a k6 failure; inspect engine.log rather than treating it as a proven agent defect.

Example (illustrative only): 2/3 trials pass, network attribution failure in trial 3. Inspect that trial's observed vs expected rows. Report execution, transaction accuracy and network accuracy separately; don't extrapolate a hallucination rate from two cases.

## 6. Optional PerfRift Judge

A separate advisory agent definition exists for Codex and Claude. Use it after deterministic evaluation. It reviews semantic coverage, clarity, uncertainty and unsupported claims; it can identify misleading conclusions such as claiming a backend root cause solely from temporal proximity. See [judge rubric](judge/README.md). It cannot override a failed test, and it does not run automatically.

## 7. Next phases

- Add Sauce Demo, Restful Booker and sanitized conversion input cases.
- Add intentionally missing/unsupported requirements and repeated generated samples; define outcomes independently before evaluating.
- Add a known-delay fetch/XHR fixture to evaluate network timing and background traffic attribution independently.
- Compare provider/model results over time with versioned baselines. Begin with the unit tests in CI; add gated fixture runs only on an approved browser-capable, isolated runner. No paid CI or automatic API invocation is configured in this starter.
- Optionally integrate evaluations into n8n after independent local validation. Existing n8n smoke workflow is unchanged.

## Validation status

The initial evaluator unit suite (11 checks, including real synthetic HTTP fixture behavior and negative controls) passed. End-to-end browser reference runs and fresh Claude/Codex generations must still be validated on the user's browser-capable machine; the development environment did not have k6 installed. No agent accuracy score is claimed yet.
