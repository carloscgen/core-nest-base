const { execSync } = require('node:child_process');

execSync('tsc -p tsconfig.seed.json', { stdio: 'inherit' });
execSync('node dist-seed/prisma/seed.js', { stdio: 'inherit' });
