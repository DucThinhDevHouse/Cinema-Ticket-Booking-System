import { generateEd25519KeyPair } from '../packages/shared-s2s/src/serviceToken.js';

const { privateKeyPem, publicKeyPem } = await generateEd25519KeyPair();

const privateBase64 = Buffer.from(privateKeyPem.trim(), 'utf8').toString('base64');
const publicBase64 = Buffer.from(publicKeyPem.trim(), 'utf8').toString('base64');

console.log(`SERVICE_JWT_PRIVATE_KEY_BASE64=${privateBase64}`);
console.log(`SERVICE_JWT_PUBLIC_KEY_BASE64=${publicBase64}`);
