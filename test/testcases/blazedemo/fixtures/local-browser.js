// Local fixture only. Separate from the public website entry point.
import { options, runJourney } from './local-flow.js';
export { options };
export default async function () { await runJourney(false); }
