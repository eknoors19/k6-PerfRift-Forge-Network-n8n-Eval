# BlazeDemo example suite
This example currently contains two supported entry points: browser/blazedemo-browser.js and network/blazedemo-network.js. Both share shared/flow.js. The local fixture is synthetic; use it for all timed tests.

From repository root:

```bash
python test/testcases/blazedemo/fixtures/fixture-e2e.py
# separate terminal
k6 run -e BASE_URL=http://127.0.0.1:8766 -e ITERATIONS=1 test/testcases/blazedemo/browser/blazedemo-browser.js
k6 run -e BASE_URL=http://127.0.0.1:8766 -e RUN_MODE=duration -e VUS=1 --out json=reports/baseline-1-vu.json test/testcases/blazedemo/browser/blazedemo-browser.js
```
See the root README for comparison, network capture and metrics. API and HTTP are reserved for future authorized scripts; do not treat them as implemented tests.
