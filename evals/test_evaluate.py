import copy
import json
import threading
import unittest
from urllib.request import urlopen, Request
from urllib.parse import urlencode
import evaluate as e

def evidence():
    raw = []
    def point(metric, value, tx=None):
        raw.append({"type": "Point", "metric": metric, "data": {"value": value, "tags": {"transaction": tx} if tx else {}}})
    for i, tx in enumerate(e.EXPECTED["transactions"]):
        point(e.NAMES["transaction"], 100 if i == 0 else 10, tx)
        point(e.NAMES["pass"], 1, tx)
    point(e.NAMES["childSum"], 70)
    point(e.NAMES["journeys"], 1)
    point(e.NAMES["journeyPass"], 1)
    point("iterations", 1)
    for _ in range(8):
        point("checks", 1)
    rows = [{"transaction": r["transaction"], "method": r["method"], "endpoint": e.BASE + r["path"],
             "status": r["status"], "resource_type": "document", "duration_ms": 5,
             "duration_source": "resource_timing"} for r in e.EXPECTED["expectedRequests"]]
    fields = {"BLAZEDEMO_RESULT": {"confirmation_id": "server-id", "selected_flight_number": "43"},
              "BLAZEDEMO_E2E": {"success": True, "launch_to_close_ms": 100, "child_transaction_sum_ms": 70},
              "BLAZEDEMO_NETWORK": {"requests": rows}}
    audit = [{"method": m, "path": p, "status": s} for m, p, s in e.expected_rows()]
    return raw, fields, audit

def verify(case="network", modify=None, exit_code=0):
    raw, fields, audit = evidence()
    if modify:
        modify(raw, fields, audit)
    log = "\n".join(k + " " + json.dumps(v) for k, v in fields.items())
    return e.verify(case, raw, log, audit, ["server-id"], exit_code)

class ValidatorTests(unittest.TestCase):
    def test_positive_forge(self): self.assertEqual(verify("forge")["status"], "PASS")
    def test_positive_network(self): self.assertEqual(verify()["status"], "PASS")
    def test_engine_failure(self): self.assertIn("k6_exit", verify(exit_code=1)["failures"])
    def test_fake_confirmation(self):
        self.assertIn("dynamic_confirmation", verify(modify=lambda r, f, a: f["BLAZEDEMO_RESULT"].update(confirmation_id="fake"))["failures"])
    def test_missing_server_post(self):
        self.assertIn("server_request_sequence", verify(modify=lambda r, f, a: a.pop())["failures"])
    def test_wrong_transaction(self):
        self.assertIn("network_attribution", verify(modify=lambda r, f, a: f["BLAZEDEMO_NETWORK"]["requests"][0].update(transaction="wrong"))["failures"])
    def test_invented_request(self):
        def mutate(r, f, a):
            f["BLAZEDEMO_NETWORK"]["requests"].append(copy.deepcopy(f["BLAZEDEMO_NETWORK"]["requests"][0]))
        self.assertIn("network_attribution", verify(modify=mutate)["failures"])
    def test_false_timing(self):
        self.assertIn("network_timing_and_type", verify(modify=lambda r, f, a: f["BLAZEDEMO_NETWORK"]["requests"][0].update(duration_ms=-1))["failures"])
    def test_failing_check(self):
        def mutate(r, f, a):
            next(x for x in r if x["metric"] == "checks")["data"]["value"] = 0
        self.assertIn("k6_checks", verify(modify=mutate)["failures"])
    def test_missing_evidence(self):
        self.assertEqual(e.verify("network", [], "", [], [], 0)["status"], "FAIL")

class FixtureTest(unittest.TestCase):
    def test_real_http_flow_and_confirmation_oracle(self):
        server = e.make_server()
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        def get(path, data=None):
            req = Request(e.BASE + path, data=urlencode(data).encode() if data else None)
            with urlopen(req, timeout=5) as resp:
                self.assertEqual(resp.status, 200)
                return resp.read().decode()
        try:
            get("/")
            get("/reserve.php", {"fromPort": "Paris", "toPort": "London"})
            get("/purchase.php", {"flight": "43"})
            fields = dict.fromkeys(["inputName","address","city","state","zipCode","creditCardMonth",
                                    "creditCardYear","nameOnCard","cardType"], "synthetic")
            fields["creditCardNumber"] = "4111111111111111"
            page = get("/confirmation.php", fields)
            self.assertEqual(e.audit_rows(server.audit), e.expected_rows())
            self.assertEqual(len(server.confirmations), 1)
            self.assertIn(server.confirmations[0], page)
        finally:
            server.shutdown()
            thread.join()
            server.server_close()

if __name__ == "__main__":
    unittest.main()
