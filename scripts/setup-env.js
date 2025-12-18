// ZentraAi - Environment Setup
// Run: node scripts/setup-env.js

const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const files = [
  { from: '.env.example', to: '.env', name: 'Root' },
  { from: 'apps/web/.env.example', to: 'apps/web/.env.local', name: 'Frontend' },
  { from: 'apps/backend/.env.example', to: 'apps/backend/.env', name: 'Backend' }
];

console.log('\n🔧 Setting up environment files...\n');

files.forEach(({ from, to, name }) => {
  const src = path.join(root, from);
  const dest = path.join(root, to);

  if (fs.existsSync(dest)) {
    console.log(`⏭️  ${name} - already exists`);
  } else if (fs.existsSync(src)) {
    fs.copyFileSync(src, dest);
    console.log(`✅ ${name} - created`);
  } else {
    console.log(`⚠️  ${name} - template not found`);
  }
});

console.log('\n📝 Edit .env with your API keys, then run: pnpm docker\n');
