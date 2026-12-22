// Turns a password into a hash you can store instead of the password itself.
// Run:  node scripts/hash-password.mjs
import { randomBytes, scryptSync } from 'crypto';
import readline from 'readline';

const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
rl._writeToOutput = (s) => { if (s.includes('Password')) process.stdout.write(s); };
rl.question('Password (typing is hidden): ', (pw) => {
  rl.close();
  console.log('');
  if (pw.length < 12) { console.error('Use at least 12 characters.'); process.exit(1); }
  const salt = randomBytes(16);
  const hash = scryptSync(pw, salt, 64, { N: 16384, r: 8, p: 1 }).toString('hex');
  console.log('Set this as ADMIN_PASSWORD_HASH and remove ADMIN_PASSWORD:\n');
  console.log(`scrypt$${salt.toString('hex')}$${hash}\n`);
  console.log('In a .env file, wrap the value in single quotes because it contains $ signs.');
});
