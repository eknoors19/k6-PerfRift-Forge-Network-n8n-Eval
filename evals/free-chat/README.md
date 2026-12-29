# Zero-cost model challenger workflow

PerfRift Forge, Network and Judge now have reusable **manual prompt packs** for four Chinese model providers. They follow the existing agent/skill pattern but consumer chat does not auto-discover repo files, execute k6 or expose a native agent registration. This adapter does not install software, use API keys, automate browser interaction or invoke a paid model.

## Free options (official information checked December 29, 2026)

| Provider | Use only | Caveat |
|---|---|---|
| [DeepSeek](https://chat.deepseek.com/) | [Official free chat](https://www.deepseek.com/en/download/), choose visible mode | Record exact UI model/mode, not an assumed flagship. API separate. |
| [Qwen Studio](https://qwen.ai/) | [Free chat](https://qwen.ai/qwenchat) | Do not claim free Qwen4-Max access; Token Plan and API are separate. |
| [Kimi](https://www.kimi.com/) | [Free Instant mode](https://www.kimi.com/en/help/others/model-mode-selection) | Membership models K3.1 Pro, K3.2 Flash and K3 use credits; skip those in the free-only test. |
| [GLM / Z.ai](https://chat.z.ai/) | Guest or free text chat only when explicitly available | Conditional: public guest chat shows GLM-5.3-Flash; [GLM-5 launch](https://z.ai/blog/glm-5) advertised free chat. No guarantee that 5.4 or any other model is free. The [API pricing page](https://docs.z.ai/guides/overview/pricing) lists GLM-4.7-Flash as free, but this workflow does not use that API or an API key. |

Free availability, quotas and model selectors can change or vary by region/account. India access and actual generation quality are not yet verified. If a model asks for payment/extra credits or only offers a paid plan, skip it. No subscription is needed by the local prompt builder/evaluator. Do not treat open weights, a free trial, or consumer chat as a free hosted API.

## How to run (Windows PowerShell, no paid services)

1. Pull changes, validate the evaluator and calibrate its reference scripts on a machine with k6/Chromium:

   ```powershell
   git pull
   python -m unittest discover -s evals -p "test_*.py" -v
   python evals/evaluate.py forge --reference
   python evals/evaluate.py network --reference
   python evals/free_chat.py --list
   ```

2. Build one complete blind prompt with provider-specific role and shared skills:

   ```powershell
   python evals/free_chat.py --provider deepseek --role forge | Set-Clipboard
   # Substitute qwen, kimi or glm; role can be forge, network or judge.
   ```

   macOS: replace `Set-Clipboard` with `pbcopy`; Linux or any terminal: omit the pipe and copy the output manually. The SHA-256 is printed to stderr as provenance, not pasted into the chat. Each provider directory includes `agents/` (Forge, Network, Judge) and `skills/free-chat-workflow/SKILL.md`; shared role skills are composed automatically from `skills/`. This prompt builder reads only a fixed allowlist of files and no expected answers, reference scripts, fixture source or user data.

3. Open the provider's **official free chat** manually, start a fresh text-only chat without memory/history from other attempts, and paste the complete prompt. No browsing, agent tools or repository upload. Use only synthetic prompts. Record the actual visible model/mode; do not guess hidden model names. Save only its generated JavaScript block under `evals/submissions/` (ignored by Git), without Markdown fences. Preserve the explanation alongside locally for later Judge review. If the model gives no usable script, record that failure; do not silently replace its answer.

4. Independently review the candidate; the evaluator is **not a security sandbox**. Use a disposable browser-capable environment with internet egress blocked and no credentials. Do not relax the oracle, add an external host or execute provider output without review. Run the selected case:

   ```powershell
   $revision = git rev-parse HEAD
   python evals/evaluate.py forge --script evals/submissions/forge-deepseek-01.js --reviewed --provider deepseek --model "<exact UI label/mode>" --agent-revision "$revision" --trials 1
   python evals/evaluate.py network --script evals/submissions/network-qwen-01.js --reviewed --provider qwen --model "<exact UI label/mode>" --agent-revision "$revision" --trials 1
   ```

   Use the exact provider ID and model/mode for each candidate. Preserve receipt-time, mode, prompt SHA-256 and any free-quota blocker locally. The existing scorecard stores provider, model, agent revision and script/oracle hashes. Compare like-for-like cases, three fresh independent generations per provider as availability allows; `--trials 3` on **one frozen script** checks runtime repeatability, not generation repeatability. Report skipped/blocked trials and costs instead of inventing results. Existing Claude and Codex agents and the n8n workflow stay unchanged.

5. Optional qualitative Judge: in a fresh session on a different provider, run `python evals/free_chat.py --provider qwen --role judge | Set-Clipboard`. Paste the generated role/skills prompt, then **only after freezing the candidate and running the deterministic evaluator**, provide the original synthetic case, candidate, approved expected criteria and sanitized scorecard. Judge is advisory; does not execute or override results. Review it independently.

## Where to start

Start with DeepSeek and Qwen; try Kimi Instant and GLM only where available without charges. These are challenger configurations for the **personal synthetic fixture only**, not production company clients. No API invocation, commercial subscription or benchmark score is included. Read [the main evaluation guide](../README.md) for the deterministic acceptance criteria and scorecards.
