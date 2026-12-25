# Sauce Demo — browser and network smoke tests

Public practice target: https://www.saucedemo.com/. [Official Sauce Labs sample application](https://github.com/saucelabs/sample-app-web).

One VU and one iteration only on the public demo. Use an approved dedicated test environment for load or duration testing. Use the same browser flow with or without network capture.

## Browser smoke test

Requires k6 and Chromium. Run from the repository root:

```powershell
k6 run -e SAUCE_USER=standard_user -e SAUCE_PASSWORD=secret_sauce --out json=reports/saucedemo-browser-smoke.json test/testcases/sauce-demo/browser/saucedemo-browser.js
```

## Network discovery + consolidated CSV

Requires Node.js in addition to k6 and Chromium. Set the public practice login in the current PowerShell environment, then run:

```powershell
$env:SAUCE_USER='standard_user'
$env:SAUCE_PASSWORD='secret_sauce'
node test/testcases/sauce-demo/network/network-report.mjs
```

The Node runner invokes the dedicated network entry point, prints a single network metrics table after the browser transaction summary, and saves timestamped raw k6 JSON and CSV to `reports/`. Each unique transaction + method + normalized URL + resource type creates one row, and repeated calls are aggregated into Avg/p50/p90/p95, Count, Pass, Fail and HTTP status counts. It classifies Sauce Demo hosts as first-party and other hosts as third-party. The report explicitly labels event elapsed timings as approximate; failed requests do not have fabricated duration samples. Timing can include browser/cache and event-delivery effects. Attribution is the active transaction when the request starts, not proof of causality; requests not observed before capture ends may be absent.

The UI-only entry point does not register network event handlers. For a direct raw-metrics network run (without the consolidated CSV postprocessor):

```powershell
k6 run -e SAUCE_USER=standard_user -e SAUCE_PASSWORD=secret_sauce --out json=reports/saucedemo-network-raw.json test/testcases/sauce-demo/network/saucedemo-network.js
```

## Browser transactions

| Transaction | Step |
|---|---|
| T00 Launch to Close | Browser page creation through closure |
| T01 Launch URL | Navigate to login page |
| T02 Login | Sign in and wait for inventory |
| T03 Add Product to Cart | Add Sauce Labs Backpack and verify cart count |
| T04 Open Cart | Verify selected item |
| T05 Start Checkout | Open checkout information |
| T06 Enter Checkout Details | Enter synthetic name/postal code; verify overview |
| T07 Finish and Verify | Complete mock purchase and verify confirmation |

Named transaction metrics: Avg, p50, p90, p95 in seconds, Count, Pass, Fail. Public demo credentials are supplied as environment variables; never use real credentials or real personal information in this sample.
