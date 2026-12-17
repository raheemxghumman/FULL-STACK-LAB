// npm run setup: creates .env from .env.example with a new random JWT secret (an existing .env is kept).
const { existsSync, readFileSync, writeFileSync } = require('node:fs');
const { randomBytes } = require('node:crypto');
const { join } = require('node:path');

const root = join(__dirname, '..');
const target = join(root, '.env');
if (existsSync(target)) {
  console.log('.env already exists, nothing to do.');
} else {
  const example = readFileSync(join(root, '.env.example'), 'utf8');
  writeFileSync(target, example.replace(/^JWT_SECRET=.*$/m, `JWT_SECRET=${randomBytes(32).toString('hex')}`));
  console.log('.env created with a random JWT_SECRET. Now run: npm start');
}
