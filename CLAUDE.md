# Claude — PerfRift Forge

@AGENTS.md

Follow the shared project guidance above. Maintain the same browser workflow, transaction naming, and report requirements as Codex. Use the relevant application-specific scripts and approved local fixtures. Do not duplicate the instructions, overwrite user changes, add Copilot, or use unauthorized client infrastructure.

## Claude skills
Select relevant instructions from .claude/skills/<skill>/SKILL.md and use the perfrift-network agent for browser network analysis. The skill set covers browser authoring, locators, CI runner guidance, linting, LoadRunner conversion guidance, reporting/observability, security, and network intelligence.

Use perfrift-forge for general authoring/migration, and perfrift-network for network diagnostics. Select input-specific skills in .claude/skills/.

For agent evaluation, follow `evals/README.md`. Use `perfrift-judge` for optional independent advisory review only; preserve deterministic results and do not edit the expected oracle during generation.
