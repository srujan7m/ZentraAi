/**
 * Tests for /api/v1/proxy/youtube endpoint
 */

import { NextRequest } from 'next/server';
import { GET } from '@/app/api/v1/proxy/youtube/route';

describe('/api/v1/proxy/youtube', () => {
    it('should return 401 without authorization header', async () => {
        const request = new NextRequest('http://localhost:3000/api/v1/proxy/youtube?q=react');

        const response = await GET(request);
        expect(response.status).toBe(401);
    });

    it('should return 400 if query parameter is missing', async () => {
        const request = new NextRequest('http://localhost:3000/api/v1/proxy/youtube', {
            headers: {
                'Authorization': 'Bearer test-key',
            },
        });

        const response = await GET(request);
        expect(response.status).toBe(400);
    });

    it('should return mock videos in mock mode', async () => {
        const request = new NextRequest('http://localhost:3000/api/v1/proxy/youtube?q=react&limit=5', {
            headers: {
                'Authorization': 'Bearer test-key',
            },
        });

        const response = await GET(request);
        const data = await response.json();

        expect(response.status).toBe(200);
        expect(data).toHaveProperty('videos');
        expect(data).toHaveProperty('metadata');
        expect(Array.isArray(data.videos)).toBe(true);
        expect(data.videos.length).toBeLessThanOrEqual(5);

        // Verify video structure
        if (data.videos.length > 0) {
            const video = data.videos[0];
            expect(video).toHaveProperty('id');
            expect(video).toHaveProperty('title');
            expect(video).toHaveProperty('channelTitle');
            expect(video).toHaveProperty('duration');
            expect(video).toHaveProperty('thumbnail');
            expect(video).toHaveProperty('url');
        }
    });

    it('should respect limit parameter', async () => {
        const request = new NextRequest('http://localhost:3000/api/v1/proxy/youtube?q=javascript&limit=3', {
            headers: {
                'Authorization': 'Bearer test-key',
            },
        });

        const response = await GET(request);
        const data = await response.json();

        expect(response.status).toBe(200);
        expect(data.videos.length).toBeLessThanOrEqual(3);
    });
});
