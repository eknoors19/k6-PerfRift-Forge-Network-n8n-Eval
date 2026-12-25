import { Counter, Trend, Rate } from 'k6/metrics';
import { check } from 'k6';

// Common named transaction metrics with one row per transaction in the summary.
export function createReporter(prefix, title, names) {
    const metrics = Object.fromEntries(names.map(name => [name, {
        duration: new Trend(name, true),
        passed: new Rate(name + '_passed')
    }]));
    const completedMetric = prefix + '_journeys_completed';
    const completed = new Counter(completedMetric);
    const journeyPassed = new Rate(prefix + '_journey_passed');

    function record(name, start, ok, measuredMs) {
        metrics[name].duration.add(Number.isFinite(measuredMs) && measuredMs >= 0 ? measuredMs : Date.now() - start);
        metrics[name].passed.add(ok);
    }
    function measure(name, action) {
        const start = Date.now();
        let ok = false, measuredMs;
        try {
            const result = action(ms => { measuredMs = ms; });
            ok = true;
            return result;
        } finally {
            record(name, start, ok, measuredMs);
        }
    }
    async function measureAsync(name, action) {
        const start = Date.now();
        let ok = false;
        try {
            const result = await action();
            ok = true;
            return result;
        } finally {
            record(name, start, ok);
        }
    }
    function assert(condition, label) {
        if (!check(condition, { [label]: value => Boolean(value) })) throw new Error(label);
    }
    function finish(start, ok) {
        record(names[0], start, ok);
        completed.add(ok ? 1 : 0);
        journeyPassed.add(ok);
    }
    return {
        measure, measureAsync, assert, finish,
        thresholds: { checks: ['rate==1'], [prefix + '_journey_passed']: ['rate==1'],
            [completedMetric]: ['count==1'] },
        handleSummary: data => renderSummary(data, names, title, completedMetric)
    };
}

function renderSummary(data, transactionNames, title, completedMetric) {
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
    const completed = values(completedMetric).count ?? 0;

    const lines = [
        '',
        title + ' TRANSACTION SUMMARY — seconds',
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
