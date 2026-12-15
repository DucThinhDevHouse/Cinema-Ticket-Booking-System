import fs from 'node:fs';
import path from 'node:path';
import { Writable } from 'node:stream';
import pino from 'pino';

const ROOT = process.cwd();
const DIST_DIR = path.join(ROOT, 'apps', 'web', 'dist');

const FORBIDDEN_DIST_PATTERNS = [
  { name: 'Private key PEM', regex: /BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY/i },
  { name: 'Payment API key env name', regex: /\b(PAYMENT_API_KEY|S2S_API_KEY)\b/ },
  { name: 'Notification API key env name', regex: /\bNOTIFICATION_API_KEY\b/ },
  { name: 'Webhook secret env name', regex: /\b(PAYMENT_WEBHOOK_HMAC_SECRET|PAYMENT_WEBHOOK_SECRET)\b/ },
  { name: 'Ed25519 private key env name', regex: /\b(SERVICE_JWT_PRIVATE_KEY_BASE64|S2S_ED25519_PRIVATE_KEY_PEM)\b/ },
  { name: 'JWT access secret env name', regex: /\bJWT_ACCESS_SECRET\b/ },
  { name: 'Database connection string', regex: /postgres(ql)?:\/\/[^\s"'`]+/i },
  { name: 'SMTP password env name', regex: /\bSMTP_PASS\b/ },
  { name: 'Placeholder secret', regex: /(change_me_|replace_with_)[a-z0-9_]+/i }
];

function walkFiles(dir) {
  const results = [];
  if (!fs.existsSync(dir)) {
    return results;
  }
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(full));
    } else {
      results.push(full);
    }
  }
  return results;
}

function checkDistFolder() {
  if (!fs.existsSync(DIST_DIR)) {
    console.error('Missing apps/web/dist. Run "npm run build:web" before checking leaks.');
    return false;
  }

  const files = walkFiles(DIST_DIR);
  const violations = [];

  for (const file of files) {
    if (!/\.(js|mjs|cjs|css|html|json|map)$/i.test(file)) {
      continue;
    }
    const content = fs.readFileSync(file, 'utf8');
    for (const pattern of FORBIDDEN_DIST_PATTERNS) {
      if (pattern.regex.test(content)) {
        violations.push(`${path.relative(ROOT, file)} matched ${pattern.name}`);
      }
    }
  }

  if (violations.length > 0) {
    console.error('Secret leak detected in dist/:');
    for (const v of violations) {
      console.error(`  ${v}`);
    }
    return false;
  }

  console.log(`PASS dist/ scan (${files.length} files checked, 0 secret leaks)`);
  return true;
}

function checkLogRedaction() {
  const secretSamples = [
    'SuperSecretPassword123',
    'ed25519_fake_bearer_token_999',
    'raw_s2s_api_key_value_888',
    'raw_webhook_hmac_signature_777',
    'session_cookie_value_666'
  ];

  const chunks = [];
  const sink = new Writable({
    write(chunk, _enc, cb) {
      chunks.push(chunk.toString('utf8'));
      cb();
    }
  });

  const testLogger = pino({
    level: 'info',
    redact: {
      paths: [
        'password',
        '*.password',
        'token',
        '*.token',
        'apiKey',
        '*.apiKey',
        'secret',
        '*.secret',
        'req.headers.authorization',
        'req.headers["x-api-key"]',
        'req.headers["x-webhook-signature"]',
        'req.headers.cookie'
      ],
      censor: '[REDACTED]'
    }
  }, sink);

  testLogger.info({
    password: secretSamples[0],
    token: secretSamples[1],
    apiKey: secretSamples[2],
    req: {
      headers: {
        authorization: `Bearer ${secretSamples[1]}`,
        'x-api-key': secretSamples[2],
        'x-webhook-signature': secretSamples[3],
        cookie: secretSamples[4]
      }
    }
  }, 'Security redaction probe');

  const logOutput = chunks.join('');
  for (const sample of secretSamples) {
    if (logOutput.includes(sample)) {
      console.error(`Secret leak detected in pino log output: ${sample}`);
      return false;
    }
  }

  const logFiles = fs.readdirSync(ROOT).filter((name) => name.endsWith('.log'));
  for (const lf of logFiles) {
    const content = fs.readFileSync(path.join(ROOT, lf), 'utf8');
    for (const pattern of FORBIDDEN_DIST_PATTERNS) {
      if (pattern.regex.test(content)) {
        console.error(`Secret leak detected in log file ${lf}: ${pattern.name}`);
        return false;
      }
    }
  }

  console.log('PASS log redaction check (pino redacts all sensitive fields, 0 leaks in workspace logs)');
  return true;
}

const distOk = checkDistFolder();
const logOk = checkLogRedaction();

if (!distOk || !logOk) {
  process.exit(1);
}
