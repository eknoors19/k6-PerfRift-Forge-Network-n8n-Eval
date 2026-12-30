import { spawnSync } from 'node:child_process';
const map = {blazedemo:'tests/blazedemo.spec.ts',sauce:'tests/sauce-demo.spec.js'};
const profile = process.argv[2];
if (!Object.hasOwn(map, profile) || process.argv.length !== 3) {
  console.error('Run npm run test:public -- blazedemo OR sauce'); process.exit(2);
}
const result = spawnSync(process.execPath, [
  'node_modules/@playwright/test/cli.js','test',map[profile],'--grep','@journey','--workers=1','--retries=0','--repeat-each=1'
], {stdio:'inherit',env:{...process.env,PW_TARGET:'public',PW_REPORT_DIR:'reports/public-'+profile}});
process.exit(result.status ?? 1);
