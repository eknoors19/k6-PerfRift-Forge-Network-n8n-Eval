# Restful Booker — API smoke test

Public API practice target: https://restful-booker.herokuapp.com. See the [official project](https://github.com/mwinteringham/restful-booker) and [API documentation](https://restful-booker.herokuapp.com/apidoc/index.html). Use only a single smoke journey on this shared public demo; for actual performance/load tests, use an authorized private instance.

## Run from the repository root

```powershell
k6 run -e BOOKER_USER=admin -e BOOKER_PASSWORD=password123 --out json=reports/restful-booker-smoke.json test/testcases/restful-booker/api/restful-booker-api.js
```

These are publicly documented practice credentials; pass real application credentials through an approved secret store, never commit or print them. No browser or network-discovery script is needed for this protocol test.

| Transaction | HTTP method and path | Validation |
|---|---|---|
| T00 End to End | Whole journey | Overall result and wall-clock time |
| T01 Auth | POST /auth | 200, token returned |
| T02 Create Booking | POST /booking | 200, generated booking ID and names |
| T03 Get Booking | GET /booking/{id} | 200, retrieved names match |
| T04 Update Booking | PUT /booking/{id} | 200, updated total price and names |

The script generates synthetic booking data, correlates its own booking ID and auth token, and updates only that booking. It executes the four requested API calls; no deletion or extra verification call is included. The public demo may periodically reset its data.

The summary reports Avg, p50, p90, p95 (seconds), Count, Pass and Fail by transaction. Individual API timings use k6 response duration when available (fallback: measured transaction elapsed time); T00 measures end-to-end elapsed time. Raw per-request HTTP metrics and status are available in the JSON output with normalized endpoint and transaction tags. The test fails if an expected response or business assertion fails. Single-sample percentiles equal the observed value.
