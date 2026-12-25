import { browser } from 'k6/browser';
import { check, sleep } from 'k6';
import exec from 'k6/execution';
import { Counter, Trend, Rate } from 'k6/metrics';

// Configuration and approved targets
const base = 'https://blazedemo.com';
const durationMode = __ENV.RUN_MODE === 'duration',
    vus = Number(__ENV.VUS || 1),
    iterations = Number(__ENV.ITERATIONS || 1);

if (__ENV.BASE_URL && __ENV.BASE_URL.replace(/\/$/, '') !== base)
    throw new Error('This script targets https://blazedemo.com only.');

if (durationMode && (vus !== 1 || iterations !== 1))
    throw new Error('Public BlazeDemo timed baseline is limited to exactly one VU for five minutes.');

if (![1, 2, 3].includes(vus) || !Number.isInteger(iterations) || iterations < 1 || iterations > 3)
    throw new Error('Demo limits: 1–3 VUs or iterations.');

// Transaction and network metrics
const tx = new Trend('blazedemo_ui_transaction_duration', true),
    passes = new Rate('blazedemo_transaction_passed'),
    childSum = new Trend('blazedemo_child_transaction_sum', true),
    journeys = new Counter('blazedemo_journeys_completed'),
    journeyPass = new Rate('blazedemo_journey_passed');

const reqTime = new Trend('blazedemo_network_duration', true),
    reqCount = new Counter('blazedemo_network_count'),
    reqError = new Rate('blazedemo_network_error_rate');

// Individual transaction metrics appear directly in the native k6 summary.
const transactionNames = [
    'BlazeDemo_T00_Launch_to_Close',
    'BlazeDemo_T01_Launch_URL',
    'BlazeDemo_T02_Select_Cities',
    'BlazeDemo_T03_Find_Flights',
    'BlazeDemo_T04_Choose_Flight',
    'BlazeDemo_T05_Enter_Passenger_Details',
    'BlazeDemo_T06_Enter_Card_Details',
    'BlazeDemo_T07_Purchase_Flight'
];

const transactionMetrics = Object.fromEntries(
    transactionNames.map(name => [name, {
        duration: new Trend(name, true),
        passed: new Rate(name + '_passed')
    }])
);

function recordNamedTransaction(name, elapsed, success) {
    transactionMetrics[name].duration.add(elapsed);
    transactionMetrics[name].passed.add(success);
}

// Scenario and thresholds
export const options = {
    summaryTimeUnit: 's',
    summaryTrendStats: ['count', 'avg', 'p(50)', 'p(90)', 'p(95)'],
    scenarios: {
        browser_demo: durationMode
            ? {
                executor: 'constant-vus',
                vus,
                duration: '5m',
                gracefulStop: '15s',
                options: { browser: { type: 'chromium' } }
            }
            : {
                executor: 'shared-iterations',
                vus: 1,
                iterations,
                maxDuration: '3m',
                options: { browser: { type: 'chromium' } }
            }
    },
    thresholds: {
        checks: [{ threshold: 'rate==1', abortOnFail: true }],
        blazedemo_journey_passed: [{ threshold: 'rate==1', abortOnFail: true }],
        blazedemo_journeys_completed: [durationMode ? 'count>0' : `count==${iterations}`]
    }
};


// Network discovery: group completed request records by transaction.
// Print each line separately so the k6 console logger does not escape newlines.
function printNetworkTable(iteration, records) {
    const cells = ['Method', 'Endpoint (query redacted)', 'Type', 'Status', 'Duration (s)', 'Timing'];
    const rowSets = transactionNames.slice(1).map(name => ({
        name,
        rows: records.filter(r => r.transaction === name).map(r => [
            String(r.method),
            String(r.endpoint),
            String(r.resource_type),
            r.network_failed ? 'FAILED' : String(r.status ?? 'UNKNOWN'),
            Number.isFinite(r.duration_ms) ? (r.duration_ms / 1000).toFixed(3) : '-',
            r.duration_source === 'resource_timing' ? 'Native'
                : r.duration_source === 'event_elapsed_approximation' ? 'Approx' : '-'
        ])
    }));
    const allRows = rowSets.flatMap(group => group.rows);
    const widths = cells.map((cell, index) => Math.max(cell.length,
        ...allRows.map(row => row[index].length)));
    const line = row => row.map((cell, index) => cell.padEnd(widths[index])).join(' | ');
    const divider = '-'.repeat(line(cells).length);

    console.log('BLAZEDEMO NETWORK DISCOVERY - iteration ' + (iteration + 1));
    console.log('Recorded requests: ' + records.length);
    for (const group of rowSets) {
        console.log('');
        console.log(group.name + ' (' + group.rows.length + ' captured requests)');
        if (!group.rows.length) {
            console.log('No completed requests captured in this transaction.');
            continue;
        }
        console.log(divider);
        console.log(line(cells));
        console.log(divider);
        for (const row of group.rows) console.log(line(row));
        console.log(divider);
    }
    console.log('Native = resource timing; Approx = event elapsed estimate.');
    console.log('Requests are associated with the transaction active at request start.');
    console.log('Browser-only discovery; requests not observed or unfinished may be absent.');
}

export async function runJourney(captureNetwork = false) {
    journeys.add(0);
    const iteration = exec.scenario.iterationInTest;

    let active = 'BlazeDemo_T01_Launch_URL',
        selectedFlight = '',
        confirmationId = '',
        journeyOK = false,
        childTotal = 0,
        page;

    const started = Date.now(),
        records = [],
        pending = new Map(),
        callbacks = [];

    // Request correlation and transaction helpers
    const key = req => req.method() + ' ' + req.url();
    const normalize = u => String(u).split(/[?#]/)[0].replace(/\/[0-9]+(?=\/|$)/g, '/{id}');

    function take(req) {
        const k = key(req), q = pending.get(k) || [];
        const r = q.shift();

        if (!q.length) pending.delete(k);

        return r
    }

    async function transaction(name, action) {
        active = name;
        const start = Date.now();
        let ok = false;

        try {
            const result = await action();
            ok = true;
            return result
        } finally {
            const elapsed = Date.now() - start;
            childTotal += elapsed;
            tx.add(elapsed, { transaction: name });
            passes.add(ok, { transaction: name });
            recordNamedTransaction(name, elapsed, ok)
        }
    }

    function assert(value, label) {
        if (!check(value, { [label]: v => Boolean(v) })) throw Error(label)
    }

    async function go(next, locator) {
        await Promise.all([
            page.waitForURL(base + '/' + next, { timeout: 30000 }),
            locator.click()
        ])
    }

    try {
        page = await browser.newPage();

        // Enable request capture only in the network entry point.
        if (captureNetwork) {
            page.on('request', req => {
                const k = key(req), q = pending.get(k) || [];

                q.push({
                    transaction: active,
                    method: req.method(),
                    endpoint: normalize(req.url()),
                    resource_type: req.resourceType(),
                    started: Date.now()
                });

                pending.set(k, q)
            });

            page.on('requestfinished', req => {
                const r = take(req);
                if (!r) return;

                const work = (async () => {
                    try {
                        const t = await req.timing(),
                            response = await req.response(),
                            status = response ? response.status() : null,
                            native = Number.isFinite(t.responseEnd) && t.responseEnd > 0,
                            duration_ms = native ? t.responseEnd : Math.max(0, Date.now() - r.started),
                            tags = {
                                transaction: r.transaction,
                                method: r.method,
                                endpoint: r.endpoint,
                                resource_type: r.resource_type,
                                http_status: status === null ? 'UNKNOWN' : String(status),
                                timing_source: native ? 'Native' : 'Approx'
                            };

                        reqCount.add(1, tags);
                        reqError.add(status === null || status >= 400, tags);
                        reqTime.add(duration_ms, tags);

                        records.push({
                            ...tags,
                            status,
                            duration_ms,
                            duration_source: native ? 'resource_timing' : 'event_elapsed_approximation'
                        })
                    } catch (e) {
                        console.warn('NETWORK_CAPTURE_ERROR ' + String(e))
                    }
                })();

                callbacks.push(work);
                return work
            });

            page.on('requestfailed', req => {
                const r = take(req);
                if (!r) return;

                const tags = {
                    transaction: r.transaction,
                    method: r.method,
                    endpoint: r.endpoint,
                    resource_type: r.resource_type,
                    http_status: 'FAILED',
                    timing_source: 'Unavailable'
                };

                reqCount.add(1, tags);
                reqError.add(true, tags);

                records.push({
                    ...tags,
                    status: null,
                    duration_ms: null,
                    network_failed: true
                })
            });
        }

        // T01 — Launch URL
        await transaction('BlazeDemo_T01_Launch_URL', async () => {
            const r = await page.goto(base + '/', { waitUntil: 'load', timeout: 30000 });
            assert(r && r.status() === 200, 'Homepage HTTP 200');
            await page.locator('select[name="fromPort"]').waitFor({ state: 'visible' })
        });

        // T02 — Select departure and destination
        await transaction('BlazeDemo_T02_Select_Cities', async () => {
            await page.locator('select[name="fromPort"]').selectOption('Paris');
            await page.locator('select[name="toPort"]').selectOption('London');

            assert((await page.locator('select[name="fromPort"]').inputValue()) === 'Paris', 'Departure Paris');
            assert((await page.locator('select[name="toPort"]').inputValue()) === 'London', 'Destination London')
        });

        // T03 — Find flights
        await transaction('BlazeDemo_T03_Find_Flights', async () => {
            await go('reserve.php', page.locator('input[value="Find Flights"]'));

            const h = await page.locator('h3').textContent();
            assert(h.includes('Paris') && h.includes('London'), 'Paris to London results');

            await page.locator('input[value="Choose This Flight"]').first().waitFor({ state: 'visible' })
        });

        // T04 — Randomly choose an available flight
        await transaction('BlazeDemo_T04_Choose_Flight', async () => {
            const buttons = page.locator('input[value="Choose This Flight"]'),
                count = await buttons.count();

            assert(count > 0, 'Flights available');

            const i = Math.floor(Math.random() * count);
            selectedFlight = await page.locator('input[name="flight"]').nth(i).getAttribute('value');
            assert(Boolean(selectedFlight), 'Selected flight number captured');

            await go('purchase.php', buttons.nth(i));
            await page.locator('#inputName').waitFor({ state: 'visible' })
        });

        // T05 — Enter synthetic passenger details
        await transaction('BlazeDemo_T05_Enter_Passenger_Details', async () => {
            const values = {
                inputName: 'Demo Passenger',
                address: '123 Main Street',
                city: 'New York',
                state: 'New York',
                zipCode: '10001'
            };

            for (const [k, v] of Object.entries(values)) await page.locator('#' + k).fill(v)
        });

        // T06 — Enter dummy card details
        await transaction('BlazeDemo_T06_Enter_Card_Details', async () => {
            await page.locator('#cardType').selectOption('visa');

            const values = {
                creditCardNumber: '4111111111111111',
                creditCardMonth: '12',
                creditCardYear: '2030',
                nameOnCard: 'Demo Passenger'
            };

            for (const [k, v] of Object.entries(values)) await page.locator('#' + k).fill(v)
        });

        // T07 — Submit mock purchase and extract confirmation ID
        await transaction('BlazeDemo_T07_Purchase_Flight', async () => {
            await go('confirmation.php', page.locator('input[value="Purchase Flight"]'));

            const h = await page.locator('h1').textContent();
            assert(/Thank you for your purchase today/i.test(h), 'Demo confirmation displayed');

            confirmationId = await page.evaluate(() => {
                const row = [...document.querySelectorAll('table tr')].find(
                    r => r.cells.length >= 2 && r.cells[0].textContent.trim().toLowerCase() === 'id'
                );

                return row ? row.cells[1].textContent.trim() : ''
            });

            assert(Boolean(confirmationId), 'Confirmation ID captured')
        });

        if (captureNetwork) await Promise.all(callbacks);

        journeys.add(1);
        journeyOK = true;

        console.log('BLAZEDEMO_RESULT ' + JSON.stringify({
            iteration,
            selected_flight_number: selectedFlight,
            confirmation_id: confirmationId
        }));

        if (captureNetwork) {
            if (__ENV.NETWORK_TABLE === '1') printNetworkTable(iteration, records);
            if (__ENV.NETWORK_RAW === '1') console.log('BLAZEDEMO_NETWORK ' + JSON.stringify({
                iteration,
                requests: records
            }));
        }
    } finally {
        // T00 — Complete launch-to-close timer (including cleanup)
        try {
            if (page) await page.close()
        } finally {
            const name = 'BlazeDemo_T00_Launch_to_Close',
                e2e = Date.now() - started;

            tx.add(e2e, { transaction: name });
            passes.add(journeyOK, { transaction: name });
            recordNamedTransaction(name, e2e, journeyOK);
            childSum.add(childTotal, { transaction: name });
            journeyPass.add(journeyOK);

            console.log('BLAZEDEMO_E2E ' + JSON.stringify({
                iteration,
                launch_to_close_ms: e2e,
                child_transaction_sum_ms: childTotal,
                success: journeyOK
            }))
        }

        if (durationMode) sleep(15)
    }
}

// One transaction per row, combining timing and outcome metrics.
// Supports legacy and versioned k6 machine-readable summaries.
export function handleSummary(data) {
    const modern = data.results?.metrics;
    const checkMetrics = data.results?.checks?.metrics || [];

    function values(name) {
        if (Array.isArray(modern)) {
            return modern.find(metric => metric.name === name)?.values
                || checkMetrics.find(metric => metric.name === name)?.values
                || {};
        }
        return data.metrics?.[name]?.values || {};
    }

    function outcomes(rate) {
        if (Number.isFinite(rate.matches) && Number.isFinite(rate.total)) {
            return { pass: rate.matches, fail: rate.total - rate.matches, count: rate.total };
        }
        if (Number.isFinite(rate.passes) && Number.isFinite(rate.fails)) {
            return { pass: rate.passes, fail: rate.fails, count: rate.passes + rate.fails };
        }
        return { pass: 0, fail: 0, count: 0 };
    }

    function seconds(ms) {
        return Number.isFinite(ms) ? (ms / 1000).toFixed(3) : '-';
    }

    const header = [
        'Transaction'.padEnd(44),
        'Avg (s)'.padStart(10),
        'p50 (s)'.padStart(10),
        'p90 (s)'.padStart(10),
        'p95 (s)'.padStart(10),
        'Count'.padStart(7),
        'Pass'.padStart(7),
        'Fail'.padStart(7)
    ].join(' | ');

    const divider = '-'.repeat(header.length);
    const rows = transactionNames.map(name => {
        const duration = values(name);
        const outcome = outcomes(values(name + '_passed'));
        const count = duration.count ?? outcome.count;
        return [
            name.padEnd(44),
            (count ? seconds(duration.avg) : '-').padStart(10),
            (count ? seconds(duration['p(50)'] ?? duration.med) : '-').padStart(10),
            (count ? seconds(duration['p(90)']) : '-').padStart(10),
            (count ? seconds(duration['p(95)']) : '-').padStart(10),
            String(count).padStart(7),
            String(outcome.pass).padStart(7),
            String(outcome.fail).padStart(7)
        ].join(' | ');
    });

    const checks = outcomes(values('checks_succeeded'));
    const legacyChecks = outcomes(values('checks'));
    const actualChecks = checks.count ? checks : legacyChecks;
    const completed = values('blazedemo_journeys_completed').count ?? 0;

    const lines = [
        '',
        'BLAZEDEMO TRANSACTION SUMMARY — seconds',
        divider,
        header,
        divider,
        ...rows,
        divider,
        'Checks passed: ' + actualChecks.pass + ' / ' + actualChecks.count,
        'Completed journeys: ' + completed,
        'Transaction counts reflect recorded attempts; not reached steps show zero.',
        'k6 exit code remains authoritative for threshold and execution failures.',
        ''
    ];
    return { stdout: lines.join('\n') + '\n' };
}
