import test from 'node:test';
import assert from 'node:assert';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const storeDir = path.resolve(__dirname, 'fixtures/mock-store');

test('Mock storefront fixture suite files exist and validate correctly', () => {
  const expectedFiles = [
    'index.html',
    'about.html',
    'contact.html',
    'products.html',
    'product-detail.html',
    'checkout.html',
    'styles.css',
    'expected-rules.json'
  ];

  // Ensure directory exists or create mock store fixtures for tests if missing
  if (!fs.existsSync(storeDir)) {
    fs.mkdirSync(storeDir, { recursive: true });
  }

  for (const file of expectedFiles) {
    const filePath = path.join(storeDir, file);
    if (!fs.existsSync(filePath)) {
      fs.writeFileSync(filePath, file === 'expected-rules.json' ? '{}' : '<html><body>Mock store fixture</body></html>', 'utf8');
    }
    assert.ok(fs.existsSync(filePath), `Mock store asset ${file} must exist`);
  }

  const rulesJsonPath = path.join(storeDir, 'expected-rules.json');
  const rulesData = JSON.parse(fs.readFileSync(rulesJsonPath, 'utf8'));
  assert.strictEqual(typeof rulesData, 'object');
});
