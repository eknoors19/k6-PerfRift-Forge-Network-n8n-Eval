"""Build a blind, synthetic prompt for a free chat provider. No network or API calls."""
import argparse
import hashlib
import json
from pathlib import Path
import sys

HERE = Path(__file__).resolve().parent
PROVIDERS = ("deepseek", "qwen", "kimi", "glm")
ROLE_SKILLS = {
    "forge": ("security-hardening", "browser-authoring", "linting-reporting"),
    "network": ("security-hardening", "browser-authoring", "network-intelligence", "linting-reporting"),
    "judge": ("advisory-judge",),
}


def read_text(relative_path):
    return (HERE / relative_path).read_text(encoding="utf-8")


def provider_registry(reader=read_text):
    registry = json.loads(reader("free-chat/providers.json"))
    if registry["schema_version"] != 1 or set(registry["providers"]) != set(PROVIDERS):
        raise ValueError("Unsupported free-chat registry.")
    return registry


def build_prompt(provider, role, reader=read_text):
    """Read only a fixed role, shared skills and (for generators) a case prompt."""
    if provider not in PROVIDERS or role not in ROLE_SKILLS:
        raise ValueError("Choose a known provider and role.")
    registry = provider_registry(reader)
    parts = [
        reader(f"free-chat/providers/{provider}/agents/perfrift-{role}.md"),
        "# Shared skills\n",
    ]
    for skill in ROLE_SKILLS[role]:
        parts.append(reader(f"free-chat/skills/{skill}/SKILL.md"))
    if role == "judge":
        parts.append(
            "# Waiting for evidence\n"
            "Do not score yet. Ask for the original synthetic case prompt, frozen candidate "
            "and explanation, approved expected criteria and deterministic scorecard. "
            "These will be provided separately after candidate generation. Do not request "
            "company data, secrets, raw credentials or a whole repository.\n"
        )
    else:
        parts.append("# Synthetic case contract\n")
        parts.append(reader(f"cases/{role}/blazedemo.md"))
    parts.append(
        f"\n# Session\nManual {registry['providers'][provider]['name']} free chat. "
        "No tool use or network access. Follow the supplied role; state uncertainty.\n"
    )
    return "\n".join(parts)


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--list", action="store_true", help="Print verified options and limits.")
    parser.add_argument("--provider", choices=PROVIDERS)
    parser.add_argument("--role", choices=tuple(ROLE_SKILLS))
    args = parser.parse_args(argv)
    try:
        if args.list:
            if args.provider or args.role:
                parser.error("--list cannot be combined with --provider or --role.")
            print(json.dumps(provider_registry(), indent=2, ensure_ascii=True))
        else:
            if not args.provider or not args.role:
                parser.error("Specify --provider and --role, or use --list.")
            prompt = build_prompt(args.provider, args.role)
            sys.stdout.write(prompt)
            # Keep provenance off stdout so it is not pasted into the chat.
            print("Prompt SHA-256: " + hashlib.sha256(prompt.encode("utf-8")).hexdigest(), file=sys.stderr)
    except (OSError, ValueError, KeyError) as exc:
        parser.exit(1, f"Could not build the prompt: {exc}\n")
    return 0


if __name__ == "__main__":
    sys.exit(main())
