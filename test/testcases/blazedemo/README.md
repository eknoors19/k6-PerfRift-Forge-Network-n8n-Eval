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
The main browser and network scripts target **https://blazedemo.com** only. They accept one smoke iteration or a controlled one-VU, five-minute baseline, with 15 seconds of pacing, and do not accept localhost or multi-user public load. For one iteration:

```bash
k6 run -e ITERATIONS=1 test/testcases/blazedemo/browser/blazedemo-browser.js
```

For local timed validation, use the explicitly separate fixture-only scripts in `test/testcases/blazedemo/fixtures/`; these are synthetic and not live-site results.

**Optional controlled live baseline** (after successful smoke; one VU, 5 minutes, fail-fast, 15-second inter-iteration pacing). BlazeMeter documents BlazeDemo as a sample testing target. No larger public workload is enabled.

```bash
k6 run -e RUN_MODE=duration -e VUS=1 --out json=reports/live-baseline-1-vu.json test/testcases/blazedemo/browser/blazedemo-browser.js
```

### Network discovery: consolidated report

Requires k6, Chromium and Node.js on PATH. From the repository root:

```bash
node test/testcases/blazedemo/network/network-report.mjs
```

Runs one iteration against the public demo, prints the existing browser transaction summary, then a single consolidated network table without k6 INFO prefixes. One row per transaction, normalized URL, HTTP method and resource type. Repeated requests are aggregated. First/third-party classification uses the BlazeDemo hostname. Status counts distinguish HTTP responses from failed requests. Timing columns (seconds) cover captured samples only; native and approximate counts make their source explicit. No timing is invented for failed requests. Each run saves a timestamped CSV (including run ID, start UTC and k6 exit code) and raw JSON metrics under `reports/`. Load the CSV into Power BI or SQL Server; blanks mean unavailable timing. Percentiles are calculated per row, not summed. Requests are attributed to the transaction active at request start; backend-only requests and incomplete observations are not included. The runner preserves k6's exit status.

For optional legacy per-transaction console logs, run the k6 network entry point directly with `-e NETWORK_TABLE=1`; `-e NETWORK_RAW=1` enables detailed JSON logs.
