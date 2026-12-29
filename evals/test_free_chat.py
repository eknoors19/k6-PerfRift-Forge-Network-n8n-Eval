import contextlib
import hashlib
import io
import json
import unittest

import free_chat as f


class FreeChatTests(unittest.TestCase):
    def test_registry_uses_four_named_manual_providers(self):
        registry = f.provider_registry()
        self.assertEqual(set(registry["providers"]), set(f.PROVIDERS))
        self.assertEqual(registry["verified_on"], "2026-12-29")
        for entry in registry["providers"].values():
            self.assertTrue(entry["url"].startswith("https://"))
            self.assertTrue(entry["sources"])
            self.assertIn("mode", entry)
            self.assertIn("qualification", entry)

    def test_all_roles_and_providers_build_from_real_files(self):
        for provider in f.PROVIDERS:
            for role in f.ROLE_SKILLS:
                with self.subTest(provider=provider, role=role):
                    prompt = f.build_prompt(provider, role)
                    self.assertIn("PerfRift " + role.capitalize(), prompt)
                    self.assertIn(f.provider_registry()["providers"][provider]["name"], prompt)
                    if role != "judge":
                        self.assertIn("http://127.0.0.1:8766", prompt)
                        self.assertIn("BlazeDemo_T00_Launch_to_Close", prompt)
                        self.assertIn("BLAZEDEMO_RESULT", prompt)
                        self.assertIn("standalone", prompt)
                    else:
                        self.assertIn("Waiting for evidence", prompt)
                        self.assertNotIn("BlazeDemo_T00_Launch_to_Close", prompt)
                        self.assertIn("deterministic_status", prompt)
                        self.assertIn("PASS/FAIL/BLOCKED", prompt)

    def test_generation_never_reads_reference_or_oracle(self):
        for provider in f.PROVIDERS:
            for role in f.ROLE_SKILLS:
                reads = []
                def audited_read(path):
                    reads.append(path)
                    return f.read_text(path)
                f.build_prompt(provider, role, reader=audited_read)
                expected = [
                    "free-chat/providers.json",
                    f"free-chat/providers/{provider}/agents/perfrift-{role}.md",
                    *[f"free-chat/skills/{skill}/SKILL.md" for skill in f.ROLE_SKILLS[role]]
                ]
                if role != "judge":
                    expected.append(f"cases/{role}/blazedemo.md")
                self.assertEqual(reads, expected)
                for path in reads:
                    self.assertFalse(path.startswith(("expected/", "fixtures/", "reports/", "submissions/", "../")))

    def test_provider_mode_is_not_inferred(self):
        registry = f.provider_registry()["providers"]
        self.assertIn("Instant", registry["kimi"]["mode"])
        self.assertIn("Do not assume", registry["qwen"]["mode"])
        self.assertIn("skip", registry["glm"]["qualification"].lower())
        self.assertIn("API/hosted inference is separate", registry["deepseek"]["qualification"])

    def test_invalid_provider_or_role_fails_before_read(self):
        def no_read(path):
            self.fail("Invalid input should not read " + path)
        for provider, role in [("../expected", "forge"), ("deepseek", "../fixtures"), ("paid", "network")]:
            with self.assertRaises(ValueError):
                f.build_prompt(provider, role, reader=no_read)

    def test_cli_list_and_prompt_checksum(self):
        output = io.StringIO()
        with contextlib.redirect_stdout(output):
            self.assertEqual(f.main(["--list"]), 0)
        self.assertEqual(set(json.loads(output.getvalue())["providers"]), set(f.PROVIDERS))
        output, error = io.StringIO(), io.StringIO()
        with contextlib.redirect_stdout(output), contextlib.redirect_stderr(error):
            self.assertEqual(f.main(["--provider", "qwen", "--role", "forge"]), 0)
        self.assertIn(hashlib.sha256(output.getvalue().encode("utf-8")).hexdigest(), error.getvalue())
        self.assertNotIn("Prompt SHA-256:", output.getvalue())

    def test_role_specific_network_contract(self):
        self.assertNotIn("BLAZEDEMO_NETWORK", f.build_prompt("deepseek", "forge"))
        self.assertIn("BLAZEDEMO_NETWORK", f.build_prompt("deepseek", "network"))


if __name__ == "__main__":
    unittest.main()
