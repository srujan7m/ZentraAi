
const { backendRequest } = require('../lib/server/api-client');

// Mock environment variables since we are running this script directly
// and api-client.ts might rely on them. 
// However, api-client.ts uses process.env which we can set before require? 
// Or we can just rely on the fallback we added (production URL).
// Ideally we load .env? But we can't easily. 
// Let's rely on the hardcoded fallback we just added!

async function probe() {
    try {
        console.log('Probing backend health...');
        const health = await backendRequest('/v1/agents/health', { method: 'GET' }).catch(e => ({ error: e.message }));
        console.log('Health:', health);

        console.log('Probing progress endpoint for dummy user...');
        const userId = 'user_2pk5...'; // Generic test ID or just "test_user"
        const progress = await backendRequest(`/v1/agents/progress/test_user_id`, { method: 'GET' }).catch(e => ({ error: e.message, status: e.status }));
        console.log('Progress (test_user_id):', JSON.stringify(progress, null, 2));

    } catch (error) {
        console.error('Probe failed:', error);
    }
}

probe();
