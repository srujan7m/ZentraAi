// ZentraAi - Health Check
// Run: node scripts/health-check.js

const http = require('http');

const services = [
    { name: 'Backend', url: 'http://localhost:8000/health', port: 8000 },
    { name: 'Frontend', url: 'http://localhost:3000', port: 3000 }
];

console.log('\n🏥 Health Check\n');

async function check({ name, url, port }) {
    return new Promise(resolve => {
        const req = http.get(url, { timeout: 5000 }, res => {
            const ok = res.statusCode === 200;
            console.log(`${ok ? '✅' : '⚠️'}  ${name} (${port}) - ${ok ? 'healthy' : 'status ' + res.statusCode}`);
            resolve(ok);
        });
        req.on('error', () => {
            console.log(`❌ ${name} (${port}) - not responding`);
            resolve(false);
        });
        req.on('timeout', () => {
            req.destroy();
            console.log(`❌ ${name} (${port}) - timeout`);
            resolve(false);
        });
    });
}

async function run() {
    const results = await Promise.all(services.map(check));
    const allOk = results.every(Boolean);

    console.log('');
    if (allOk) {
        console.log('✅ All services healthy');
        console.log('   Frontend: http://localhost:3000');
        console.log('   API Docs: http://localhost:8000/docs\n');
    } else {
        console.log('⚠️  Some services not running. Try: pnpm docker\n');
        process.exit(1);
    }
}

run();
