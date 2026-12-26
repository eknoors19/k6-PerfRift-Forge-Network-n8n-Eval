"""Independent local smoke evaluator. Run from repo root; Python standard library only."""
import argparse
import collections
import hashlib
import json
import math
import os
from pathlib import Path
import shutil
import subprocess
import sys
import threading
from datetime import datetime, timezone
from urllib.parse import urlsplit
from uuid import uuid4

from fixtures.blazedemo import make_server

ROOT = Path(__file__).resolve().parent.parent
HERE = ROOT / "evals"
BASE = "http://127.0.0.1:8766"
EXPECTED = json.loads((HERE / "expected/blazedemo.json").read_text(encoding="utf-8"))
NAMES = EXPECTED["metricNames"]


def points(raw):
    return [r for r in raw if r.get("type") == "Point"]


def metric(raw, name, tag=None):
    return [r["data"]["value"] for r in points(raw)
            if r.get("metric") == name and
            (tag is None or r["data"].get("tags", {}).get("transaction") == tag)]


def record(log, prefix):
    # --console-output with raw log format produces one message per line.
    found = []
    for line in log.splitlines():
        if line.startswith(prefix + " "):
            try:
                found.append(json.loads(line[len(prefix) + 1:]))
            except ValueError:
                return None
    return found[0] if len(found) == 1 and isinstance(found[0], dict) else None


def numeric(v):
    return isinstance(v, (int, float)) and not isinstance(v, bool) and math.isfinite(v)


def expected_rows():
    return [(r["method"], r["path"], r["status"]) for r in EXPECTED["expectedRequests"]]


def audit_rows(audit):
    return [(r["method"], r["path"], r["status"]) for r in audit
            if not (r["method"] == "GET" and r["path"] in EXPECTED["knownOptionalNoise"])]


def verify(case, raw, log, audit, confirmations, exit_code):
    checks = {}
    def add(name, passed, evidence):
        checks[name] = {"pass": bool(passed), "evidence": evidence}
    add("k6_exit", exit_code == 0, exit_code)
    observed = audit_rows(audit)
    add("server_request_sequence", observed == expected_rows(), observed)
    add("server_generated_one_confirmation", len(confirmations) == 1, len(confirmations))
    result = record(log, "BLAZEDEMO_RESULT") or {}
    add("dynamic_confirmation", len(confirmations) == 1 and
        result.get("confirmation_id") == confirmations[0], "compare script output with server-issued ID")
    add("selected_flight", str(result.get("selected_flight_number")) in {"43", "234", "9696"},
        result.get("selected_flight_number"))
    k6checks = metric(raw, "checks")
    add("k6_checks", len(k6checks) >= EXPECTED["minimumChecks"] and all(v == 1 for v in k6checks),
        {"passed": sum(v == 1 for v in k6checks), "total": len(k6checks)})
    journey = metric(raw, NAMES["journeys"])
    add("completed_journey", bool(journey) and sum(journey) == 1 and
        metric(raw, NAMES["journeyPass"]) == [1], journey)
    add("one_iteration", sum(metric(raw, "iterations")) == 1, metric(raw, "iterations"))
    durations = {}
    passes = {}
    for tx in EXPECTED["transactions"]:
        durations[tx] = metric(raw, NAMES["transaction"], tx)
        passes[tx] = metric(raw, NAMES["pass"], tx)
    seen = {r["data"].get("tags", {}).get("transaction") for r in points(raw)
            if r.get("metric") == NAMES["transaction"]}
    add("transaction_names_and_samples",
        seen == set(EXPECTED["transactions"]) and
        all(len(v) == 1 and numeric(v[0]) and v[0] >= 0 for v in durations.values()),
        durations)
    add("transaction_passes", all(v == [1] for v in passes.values()), passes)
    e2e = record(log, "BLAZEDEMO_E2E") or {}
    t00 = durations[EXPECTED["transactions"][0]]
    child = [v[0] for t, v in durations.items() if t != EXPECTED["transactions"][0] and len(v) == 1]
    child_total = metric(raw, NAMES["childSum"])
    valid_timing = (len(t00) == 1 and numeric(t00[0]) and len(child) == 7 and all(numeric(v) for v in child)
                    and len(child_total) == 1 and numeric(child_total[0])
                    and e2e.get("success") is True and numeric(e2e.get("launch_to_close_ms"))
                    and numeric(e2e.get("child_transaction_sum_ms")))
    add("end_to_end_timing", valid_timing and t00[0] >= sum(child) and
        abs(child_total[0] - sum(child)) <= 1 and
        abs(e2e["child_transaction_sum_ms"] - child_total[0]) <= 1 and
        abs(e2e["launch_to_close_ms"] - t00[0]) <= 1, e2e)
    if case == "network":
        net = record(log, "BLAZEDEMO_NETWORK") or {}
        rows = net.get("requests")
        valid = isinstance(rows, list) and bool(rows)
        actual = []
        timing_ok = True
        if valid:
            for r in rows:
                if not isinstance(r, dict):
                    valid = False
                    break
                url = urlsplit(str(r.get("endpoint", "")))
                if (url.scheme, url.netloc) != ("http", "127.0.0.1:8766"):
                    valid = False
                if r.get("method") == "GET" and url.path in EXPECTED["knownOptionalNoise"] and (
                    url.scheme, url.netloc) == ("http", "127.0.0.1:8766"):
                    continue
                actual.append((r.get("transaction"), r.get("method"), url.path, r.get("status")))
                timing_ok &= (numeric(r.get("duration_ms")) and r["duration_ms"] >= 0 and
                              r.get("duration_source") in {"resource_timing", "event_elapsed_approximation"}
                              and r.get("resource_type") == "document")
        expected = [(r["transaction"], r["method"], r["path"], r["status"])
                    for r in EXPECTED["expectedRequests"]]
        # Check exact multiplicities, not order of asynchronous completions.
        add("network_attribution", valid and collections.Counter(actual) == collections.Counter(expected),
            {"observed": actual, "expected": expected})
        add("network_timing_and_type", valid and bool(actual) and timing_ok,
            "finite nonnegative durations, explicit source, document requests")
    failures = [name for name, v in checks.items() if not v["pass"]]
    return {"status": "PASS" if not failures else "FAIL",
            "passed": len(checks) - len(failures), "total": len(checks),
            "failures": failures, "checks": checks}


def dump(path, obj):
    path.write_text(json.dumps(obj, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")


def load_raw(path):
    if not path.exists():
        return []
    return [json.loads(line) for line in path.read_text(encoding="utf-8").splitlines() if line.strip()]


def trial(case, script, dest, k6):
    dest.mkdir()
    try:
        server = make_server()
    except OSError as e:
        return {"status": "BLOCKED", "reason": "Fixture port unavailable: " + str(e)}
    worker = threading.Thread(target=server.serve_forever, daemon=True)
    worker.start()
    raw, log = dest / "raw.jsonl", dest / "console.log"
    config = dest / "empty-k6-config.json"
    dump(config, {})
    cmd = [k6, "run", "--once", "--config", str(config), "--quiet", "--no-color",
           "--log-format", "raw", "--console-output", str(log), "--out", "json=" + str(raw),
           "-e", "BASE_URL=" + BASE, "-e", "ITERATIONS=1", str(script)]
    env = {k: v for k, v in os.environ.items()
           if k.upper() in {"PATH", "SYSTEMROOT", "WINDIR", "COMSPEC", "PATHEXT", "HOME", "USERPROFILE",
                            "APPDATA", "LOCALAPPDATA", "TEMP", "TMP", "TMPDIR", "LANG",
                            "K6_BROWSER_EXECUTABLE_PATH"}}
    env["K6_NO_USAGE_REPORT"] = "true"
    try:
        with (dest / "engine.log").open("w", encoding="utf-8") as out:
            completed = subprocess.run(cmd, cwd=ROOT, env=env, stdout=out, stderr=subprocess.STDOUT,
                                       timeout=180, check=False)
        code = completed.returncode
    except (subprocess.TimeoutExpired, OSError) as e:
        return {"status": "BLOCKED", "reason": str(e)}
    finally:
        server.shutdown()
        worker.join()
        server.server_close()
        dump(dest / "server.json", {"requests": server.audit, "confirmation_ids": server.confirmations})
    try:
        result = verify(case, load_raw(raw), log.read_text(encoding="utf-8") if log.exists() else "",
                        server.audit, server.confirmations, code)
    except (ValueError, KeyError, TypeError, OSError) as e:
        result = {"status": "FAIL", "reason": "Malformed or absent evidence: " + str(e)}
    dump(dest / "result.json", result)
    return result


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("case", choices=["forge", "network"])
    inputs = p.add_mutually_exclusive_group(required=True)
    inputs.add_argument("--reference", action="store_true", help="Validate the existing fixture script, NOT an AI generation")
    inputs.add_argument("--script", type=Path, help="Standalone reviewed AI-generated JS file under evals/submissions")
    p.add_argument("--reviewed", action="store_true", help="Confirm generated code has been reviewed and isolated before execution")
    p.add_argument("--provider", default="manual")
    p.add_argument("--model", default="not-recorded")
    p.add_argument("--agent-revision", default="not-recorded")
    p.add_argument("--trials", type=int, choices=[1, 2, 3], default=2)
    a = p.parse_args()
    k6 = shutil.which("k6")
    if not k6:
        p.error("k6 is not installed or on PATH. No evaluation was run.")
    if a.reference:
        script = ROOT / "test/testcases/blazedemo/fixtures" / (
            "local-network.js" if a.case == "network" else "local-browser.js")
    else:
        script = a.script.resolve()
        if not script.is_relative_to((HERE / "submissions").resolve()) or script.suffix != ".js" or not script.is_file():
            p.error("Use a .js file inside evals/submissions.")
        if not a.reviewed:
            p.error("Review code and run in an isolated, egress-restricted environment before supplying --reviewed.")
    if not script.exists():
        p.error("Script missing.")
    run = HERE / "reports" / (datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ") + "-" + uuid4().hex[:6])
    run.mkdir(parents=True)
    results = [trial(a.case, script, run / f"trial-{i+1}", k6) for i in range(a.trials)]
    passed = sum(r["status"] == "PASS" for r in results)
    status = "PASS" if passed == len(results) else ("BLOCKED" if any(r["status"] == "BLOCKED" for r in results) else "FAIL")
    report = {"case": a.case, "kind": "reference" if a.reference else "agent_submission",
              "provider": a.provider, "model": a.model, "agent_revision": a.agent_revision,
              "script": str(script.relative_to(ROOT)), "script_sha256": hashlib.sha256(script.read_bytes()).hexdigest(),
              "oracle_sha256": hashlib.sha256((HERE / "expected/blazedemo.json").read_bytes()).hexdigest(),
              "status": status, "passed_trials": passed, "total_trials": len(results), "trials": results}
    dump(run / "scorecard.json", report)
    print(json.dumps({"status": status, "passed_trials": passed, "total_trials": len(results),
                      "report": str(run / "scorecard.json")}, indent=2))
    return 0 if status == "PASS" else 1


if __name__ == "__main__":
    sys.exit(main())
