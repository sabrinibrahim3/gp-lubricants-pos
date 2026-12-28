import crypto from 'node:crypto';
import fs from 'node:fs';

const checksumFile = 'tests/protected-files.sha256';
const lines = fs
  .readFileSync(checksumFile, 'utf8')
  .split(/\r?\n/)
  .map((line) => line.trim())
  .filter((line) => line && !line.startsWith('#'));

if (lines.length === 0) {
  throw new Error(`No checksum entries found in ${checksumFile}`);
}

for (const line of lines) {
  const match = line.match(/^([0-9a-f]{64})\s+\*?(.+)$/i);
  if (!match) {
    throw new Error(`Malformed checksum line in ${checksumFile}: ${line}`);
  }
  const [, expectedHash, targetPath] = match;
  if (!fs.existsSync(targetPath)) {
    throw new Error(`Protected file is missing: ${targetPath}`);
  }
  const actualHash = crypto
    .createHash('sha256')
    .update(fs.readFileSync(targetPath))
    .digest('hex');

  if (actualHash !== expectedHash.toLowerCase()) {
    throw new Error(
      `Protected file checksum mismatch for ${targetPath}! Expected ${expectedHash}, got ${actualHash}. Do not modify protected files.`
    );
  }
  console.log(`PASS: ${targetPath} matches frozen SHA-256 (${actualHash.slice(0, 12)}...)`);
}
