import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import YAML from 'yaml';
import { generatePaymentOpenApi } from '@cinema/shared-s2s/openapi';

export function buildPaymentOpenApi() {
  return generatePaymentOpenApi();
}

const isMain =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isMain) {
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const outPath = path.resolve(__dirname, '../../../../docs/openapi/payment.openapi.yaml');
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, YAML.stringify(buildPaymentOpenApi(), { lineWidth: 120 }), 'utf8');
  console.log(`Generated OpenAPI 3.1 spec at ${outPath}`);
}
