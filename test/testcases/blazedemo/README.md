# BlazeDemo example suite
This example currently contains two supported entry points: browser/blazedemo-browser.js and network/blazedemo-network.js. Both share shared/flow.js. The local fixture is synthetic; use it for all timed tests.

From repository root:

```bash
python test/testcases/blazedemo/fixtures/fixture-e2e.py
# separate terminal
k6 run -e BASE_URL=http://127.0.0.1:8766 -e ITERATIONS=1 test/testcases/blazedemo/fixtures/local-browser.js
k6 run -e BASE_URL=http://127.0.0.1:8766 -e RUN_MODE=duration -e VUS=1 --out json=reports/baseline-1-vu.json test/testcases/blazedemo/fixtures/local-browser.js
```
See the root README for comparison, network capture and metrics. API and HTTP are reserved for future authorized scripts; do not treat them as implemented tests.

### Actual BlazeDemo URL
The main browser and network scripts target **https://blazedemo.com** only. They are smoke-only and do not accept localhost or timed public load. For one iteration:

```bash
k6 run -e ITERATIONS=1 test/testcases/blazedemo/browser/blazedemo-browser.js
```

For local timed validation, use the explicitly separate fixture-only scripts in `test/testcases/blazedemo/fixtures/`; these are synthetic and not live-site results.
