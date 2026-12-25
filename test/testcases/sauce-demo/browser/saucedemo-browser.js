import { browser } from 'k6/browser';
import exec from 'k6/execution';
import { Counter, Trend, Rate } from 'k6/metrics';
import { createReporter } from '../../shared/transaction-summary.js';

// Public Sauce Demo: fixed one-VU, one-iteration smoke journey.
const base = 'https://www.saucedemo.com';
const user = __ENV.SAUCE_USER;
const password = __ENV.SAUCE_PASSWORD;
if (!user || !password) throw new Error('Set SAUCE_USER and SAUCE_PASSWORD to the public demo credentials.');
if (__ENV.RUN_MODE === 'duration') throw new Error('Public Sauce Demo is smoke-only.');

const names = [
    'SauceDemo_T00_Launch_to_Close',
    'SauceDemo_T01_Launch_URL',
    'SauceDemo_T02_Login',
    'SauceDemo_T03_Add_Product_To_Cart',
    'SauceDemo_T04_Open_Cart',
    'SauceDemo_T05_Start_Checkout',
    'SauceDemo_T06_Enter_Checkout_Details',
    'SauceDemo_T07_Finish_And_Verify'
];
const reporter = createReporter('saucedemo', 'SAUCE DEMO', names);
const { assert } = reporter;
const reqTime = new Trend('saucedemo_network_duration', true);
const reqCount = new Counter('saucedemo_network_count');
const reqError = new Rate('saucedemo_network_error_rate');

export const options = {
    summaryTimeUnit: 's',
    summaryTrendStats: ['count','avg','p(50)','p(90)','p(95)'],
    scenarios: { browser_smoke: { executor: 'shared-iterations', vus: 1, iterations: 1,
        maxDuration: '3m', options: { browser: { type: 'chromium' } } } },
    thresholds: reporter.thresholds
};

// Browser-observed network instrumentation, enabled only by the network entry point.
// Use elapsed event timing (explicitly approximate), avoiding unsupported native timing units.
function attachNetwork(page, getActive) {
    const pending = new Map();
    const callbacks = [];
    const key = req => req.method() + ' ' + req.url();
    const normalize = url => String(url).split(/[?#]/)[0].replace(/\/[0-9]+(?=\/|$)/g, '/{id}');
    function take(req) {
        const k = key(req), queue = pending.get(k) || [], record = queue.shift();
        if (!queue.length) pending.delete(k);
        return record;
    }
    function recordRequest(r, status, duration, failed) {
        const tags = { transaction: r.transaction, method: r.method,
            endpoint: r.endpoint, resource_type: r.resource_type,
            http_status: failed ? 'FAILED' : status === null ? 'UNKNOWN' : String(status),
            timing_source: duration === null ? 'Unavailable' : 'Approx' };
        reqCount.add(1, tags);
        reqError.add(failed || status === null || status >= 400, tags);
        if (duration !== null) reqTime.add(duration, tags);
    }
    page.on('request', req => {
        const k = key(req), queue = pending.get(k) || [];
        queue.push({ transaction: getActive(), method: req.method(),
            endpoint: normalize(req.url()), resource_type: req.resourceType(), start: Date.now() });
        pending.set(k, queue);
    });
    page.on('requestfinished', req => {
        const r = take(req);
        if (!r) return;
        const duration = Math.max(0, Date.now() - r.start);
        const work = (async () => {
            let status = null;
            try {
                const response = await req.response();
                status = response ? response.status() : null;
            } catch { /* mark unavailable HTTP status; do not invent it */ }
            recordRequest(r, status, duration, false);
        })();
        callbacks.push(work);
        return work;
    });
    page.on('requestfailed', req => {
        const r = take(req);
        if (r) recordRequest(r, null, null, true);
    });
    return async () => {
        // Wait for already-dispatched request handlers before page closure.
        await Promise.all(callbacks);
    };
}

export async function runJourney(captureNetwork = false) {
    if (exec.scenario.iterationInTest !== 0 || exec.instance.vusActive !== 1)
        throw new Error('Public demo guard: only one smoke iteration with one VU.');
    const start = Date.now();
    let success = false, page, flushNetwork;
    let active = names[1];
    const transaction = (name, action) => {
        active = name;
        return reporter.measureAsync(name, action);
    };
    const visible = locator => locator.waitFor({ state: 'visible', timeout: 30000 });

    try {
        page = await browser.newPage();
        if (captureNetwork) flushNetwork = attachNetwork(page, () => active);

        // T01 — open the login page.
        await transaction(names[1], async () => {
            const response = await page.goto(base + '/', { waitUntil: 'load', timeout: 30000 });
            assert(response && response.status() === 200, 'Launch HTTP 200');
            await visible(page.locator('#user-name'));
        });

        // T02 — log in and confirm the inventory page.
        await transaction(names[2], async () => {
            await page.locator('#user-name').fill(user);
            await page.locator('#password').fill(password);
            await page.locator('#login-button').click();
            await visible(page.locator('#add-to-cart-sauce-labs-backpack'));
            assert(page.url().includes('/inventory.html'), 'Inventory page reached');
        });

        // T03 — add a single product.
        await transaction(names[3], async () => {
            await page.locator('#add-to-cart-sauce-labs-backpack').click();
            const badge = page.locator('.shopping_cart_badge');
            await visible(badge);
            assert((await badge.textContent()).trim() === '1', 'One item in cart');
        });

        // T04 — open the cart and verify the selected product.
        await transaction(names[4], async () => {
            await page.locator('.shopping_cart_link').click();
            await visible(page.locator('#checkout'));
            assert((await page.locator('.inventory_item_name').textContent()).trim() === 'Sauce Labs Backpack', 'Correct cart item');
        });

        // T05 — start checkout.
        await transaction(names[5], async () => {
            await page.locator('#checkout').click();
            await visible(page.locator('#first-name'));
            assert(page.url().includes('/checkout-step-one.html'), 'Checkout information page reached');
        });

        // T06 — complete checkout information with synthetic data.
        await transaction(names[6], async () => {
            await page.locator('#first-name').fill('Demo');
            await page.locator('#last-name').fill('Passenger');
            await page.locator('#postal-code').fill('10001');
            await page.locator('#continue').click();
            await visible(page.locator('#finish'));
            assert(page.url().includes('/checkout-step-two.html'), 'Order overview reached');
        });

        // T07 — finish and verify the mock order confirmation.
        await transaction(names[7], async () => {
            await page.locator('#finish').click();
            const confirmation = page.locator('.complete-header');
            await visible(confirmation);
            assert((await confirmation.textContent()).trim() === 'Thank you for your order!', 'Order confirmed');
        });
        success = true;
    } finally {
        try {
            try {
                if (flushNetwork) await flushNetwork();
            } finally {
                if (page) await page.close();
            }
        } catch (error) {
            success = false;
            throw error;
        } finally {
            reporter.finish(start, success);
        }
    }
}
export default async function () { await runJourney(false); }
export const handleSummary = reporter.handleSummary;
