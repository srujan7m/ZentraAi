/**
 * Tests for /api/v1/agents/planner endpoint
 */

import { NextRequest } from 'next/server';
import { POST } from '@/app/api/v1/agents/planner/route';

describe('/api/v1/agents/planner', () => {
    it('should return 401 without authorization header', async () => {
        const request = new NextRequest('http://localhost:3000/api/v1/agents/planner', {
            method: 'POST',
            body: JSON.stringify({ goal: 'full-stack', score: 75 }),
        });

        const response = await POST(request);
        expect(response.status).toBe(401);
    });

    it('should return roadmap in mock mode with valid auth', async () => {
        const request = new NextRequest('http://localhost:3000/api/v1/agents/planner', {
            method: 'POST',
            headers: {
                'Authorization': 'Bearer test-key',
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ goal: 'full-stack', score: 75 }),
        });

        const response = await POST(request);
        const data = await response.json();

        expect(response.status).toBe(200);
        expect(data).toHaveProperty('roadmap');
        expect(data).toHaveProperty('metadata');
        expect(Array.isArray(data.roadmap)).toBe(true);
        expect(data.metadata).toHaveProperty('goal');
        expect(data.metadata).toHaveProperty('difficulty');
    });

    it('should return appropriate difficulty based on score', async () => {
        const lowScoreRequest = new NextRequest('http://localhost:3000/api/v1/agents/planner', {
            method: 'POST',
            headers: {
                'Authorization': 'Bearer test-key',
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ goal: 'backend', score: 30 }),
        });

        const response = await POST(lowScoreRequest);
        const data = await response.json();

        expect(response.status).toBe(200);
        expect(data.metadata.difficulty).toBe('beginner');
    });
});
