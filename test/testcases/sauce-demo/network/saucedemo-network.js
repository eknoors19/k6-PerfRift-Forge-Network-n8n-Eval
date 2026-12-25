// Use the exact same browser workflow, with network capture enabled.
import { runJourney, options, handleSummary } from '../browser/saucedemo-browser.js';
export { options, handleSummary };
export default async function () { await runJourney(true); }
