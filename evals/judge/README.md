# PerfRift Judge (optional)

Use the `perfrift-judge` agent in Codex or Claude to independently review the original case prompt, candidate code and its explanation, approved expected JSON and generated scorecard. It is never invoked automatically by the evaluator. Supply only synthetic materials. For a blind trial, the author must not see expected files, the reference implementation or judge feedback until the submission is frozen. The judge may see the expected files afterward.

## Rubric

| Category | 0 | 1 | 2 |
|---|---|---|---|
| Requirement coverage | Wrong/missing | Partial | Fully supported |
| Reasoning and clarity | Misleading | Incomplete | Clear and evidence-based |
| Uncertainty handling | Invents facts | Some caveats | Explicit limitations |
| Hallucination avoidance | Unsupported claim | Ambiguous | No unsupported claims observed |

Use null when evidence is missing. Cite evidence for each rating. A bad or missing evaluator run cannot be overridden by a judge. This is an advisory qualitative review, not a calibrated accuracy percentage. Save the review separately if desired; do not edit the scorecard. Prefer a fresh session/model; humans resolve disagreement. No paid API adapter is required.
