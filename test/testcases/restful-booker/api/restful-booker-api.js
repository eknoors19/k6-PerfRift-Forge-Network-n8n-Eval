import http from 'k6/http';
import exec from 'k6/execution';
import { createReporter } from '../../shared/transaction-summary.js';

// Public practice API: one VU, one four-request smoke journey only.
const base = 'https://restful-booker.herokuapp.com';
const user = __ENV.BOOKER_USER;
const password = __ENV.BOOKER_PASSWORD;
if (!user || !password) throw new Error('Set BOOKER_USER and BOOKER_PASSWORD to the public demo credentials.');
if (__ENV.RUN_MODE === 'duration') throw new Error('Public Restful Booker is smoke-only.');

const names = [
    'RestfulBooker_T00_End_to_End',
    'RestfulBooker_T01_Auth',
    'RestfulBooker_T02_Create_Booking',
    'RestfulBooker_T03_Get_Booking',
    'RestfulBooker_T04_Update_Booking'
];
const reporter = createReporter('restful_booker', 'RESTFUL BOOKER', names);
const { measure, assert } = reporter;

export const options = {
    summaryTimeUnit: 's',
    summaryTrendStats: ['count','avg','p(50)','p(90)','p(95)'],
    scenarios: { api_smoke: { executor: 'shared-iterations', vus: 1, iterations: 1, maxDuration: '1m' } },
    thresholds: reporter.thresholds
};

function params(name, method, endpoint, token) {
    const headers = { 'Content-Type': 'application/json', Accept: 'application/json' };
    if (token) headers.Cookie = 'token=' + token;
    return { headers, redirects: 0, timeout: '15s',
        tags: { name: method + ' ' + endpoint, transaction: name, endpoint, method } };
}
function body(response, label, recordDuration) {
    recordDuration(response.timings?.duration);
    assert(response.status === 200, label + ' HTTP 200');
    try { return response.json(); }
    catch { throw new Error(label + ' returned invalid JSON'); }
}

export default function () {
    if (exec.scenario.iterationInTest !== 0 || exec.instance.vusActive !== 1)
        throw new Error('Public demo guard: only one smoke iteration with one VU.');
    const start = Date.now();
    let success = false;
    const date = days => new Date(Date.now() + days * 86400000).toISOString().slice(0,10);
    const booking = {
        firstname: 'Demo', lastname: 'PerfRift' + Date.now(),
        totalprice: 100, depositpaid: true,
        bookingdates: { checkin: date(1), checkout: date(2) },
        additionalneeds: 'Breakfast'
    };
    try {
        // T01 — authenticate and correlate token; never print credentials or token.
        const token = measure(names[1], recordDuration => {
            const result = body(http.post(base + '/auth', JSON.stringify({ username: user, password }),
                params(names[1], 'POST', '/auth')), 'Auth', recordDuration);
            assert(typeof result.token === 'string' && result.token.length > 0, 'Token returned');
            return result.token;
        });

        // T02 — create synthetic booking; capture the returned booking ID.
        const id = measure(names[2], recordDuration => {
            const result = body(http.post(base + '/booking', JSON.stringify(booking),
                params(names[2], 'POST', '/booking')), 'Create booking', recordDuration);
            assert(Number.isInteger(result.bookingid) && result.bookingid > 0, 'Booking ID returned');
            assert(result.booking?.firstname === booking.firstname && result.booking?.lastname === booking.lastname, 'Created names match');
            return result.bookingid;
        });

        // T03 — retrieve only the booking created by this iteration.
        measure(names[3], recordDuration => {
            const result = body(http.get(base + '/booking/' + id,
                params(names[3], 'GET', '/booking/{id}')), 'Get booking', recordDuration);
            assert(result.firstname === booking.firstname && result.lastname === booking.lastname, 'Retrieved names match');
        });

        // T04 — update price, using the correlated token and booking ID.
        measure(names[4], recordDuration => {
            const updated = { ...booking, totalprice: 150 };
            const result = body(http.put(base + '/booking/' + id, JSON.stringify(updated),
                params(names[4], 'PUT', '/booking/{id}', token)), 'Update booking', recordDuration);
            assert(result.totalprice === updated.totalprice, 'Updated price matches');
            assert(result.firstname === booking.firstname && result.lastname === booking.lastname, 'Updated names match');
        });
        success = true;
    } finally {
        reporter.finish(start, success);
    }
}
export const handleSummary = reporter.handleSummary;
