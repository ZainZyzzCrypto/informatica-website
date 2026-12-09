const fs = require('node:fs');
const path = require('node:path');
const { parseEnv } = require('node:util');
const { spawnSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const operation = process.argv[2];
if (!['dev', 'check', 'deploy', 'whoami'].includes(operation)) {
  console.error('Choose dev, check, deploy, or whoami.');
  process.exit(1);
}

const env = { ...process.env, WRANGLER_SEND_METRICS: 'false' };
const file = path.join(root, '.env');
if (fs.existsSync(file)) {
  const values = parseEnv(fs.readFileSync(file, 'utf8'));
  for (const name of ['CLOUDFLARE_API_TOKEN', 'CLOUDFLARE_API_KEY', 'CLOUDFLARE_EMAIL', 'CLOUDFLARE_ACCOUNT_ID']) {
    if (values[name]?.trim()) env[name] = values[name].trim();
  }
}

if (env.CLOUDFLARE_API_TOKEN) {
  delete env.CLOUDFLARE_API_KEY;
  delete env.CLOUDFLARE_EMAIL;
}
if (['deploy', 'whoami'].includes(operation) && !env.CLOUDFLARE_API_TOKEN && !(env.CLOUDFLARE_API_KEY && env.CLOUDFLARE_EMAIL)) {
  console.error('Save your API token in .env, or fill in both the Global API Key and account email.');
  process.exit(1);
}

if (operation !== 'whoami') require('./build-site.cjs');
const args = operation === 'check' ? ['deploy', '--dry-run'] : [operation];
const wrangler = path.join(root, 'node_modules', 'wrangler', 'bin', 'wrangler.js');
const result = spawnSync(process.execPath, [wrangler, ...args], { cwd: root, env, stdio: 'inherit' });
if (result.error) console.error('Could not start Wrangler. Install project dependencies first.');
process.exit(result.status ?? 1);
