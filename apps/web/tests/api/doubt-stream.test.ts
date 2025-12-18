/**
 * Tests for /api/v1/agents/doubt-assistant/stream endpoint (SSE streaming)
 */

import { NextRequest } from 'next/server';
import { POST } from '@/app/api/v1/agents/doubt-assistant/stream/route';

describe('/api/v1/agents/doubt-assistant/stream', () => {
    it('should return 401 without authorization header', async () => {
        const request = new NextRequest('http://localhost:3000/api/v1/agents/doubt-assistant/stream', {
            method: 'POST',
            body: JSON.stringify({ messages: [{ role: 'user', content: 'What is React?' }] }),
        });

        const response = await POST(request);
        expect(response.status).toBe(401);
    });

    it('should return 400 if messages are missing', async () => {
        const request = new NextRequest('http://localhost:3000/api/v1/agents/doubt-assistant/stream', {
            method: 'POST',
            headers: {
                'Authorization': 'Bearer test-key',
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ messages: [] }),
        });

        const response = await POST(request);
        expect(response.status).toBe(400);
    });

    it('should stream SSE events with valid auth', async () => {
        const request = new NextRequest('http://localhost:3000/api/v1/agents/doubt-assistant/stream', {
            method: 'POST',
            headers: {
                'Authorization': 'Bearer test-key',
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                messages: [{ role: 'user', content: 'What is React?' }],
            }),
        });

        const response = await POST(request);

        expect(response.status).toBe(200);
        expect(response.headers.get('content-type')).toBe('text/event-stream');
        expect(response.headers.get('cache-control')).toBe('no-cache, no-transform');

        // Read stream
        const reader = response.body?.getReader();
        const decoder = new TextDecoder();
        let receivedEvents: string[] = [];
        let done = false;

        while (!done && receivedEvents.length < 10) {
            const { value, done: streamDone } = await reader!.read();
            done = streamDone;
            if (value) {
                const text = decoder.decode(value);
                receivedEvents.push(text);
            }
        }

        // Should have received at least one event
        expect(receivedEvents.length).toBeGreaterThan(0);

        // Events should be in SSE format (data: {...}\n\n)
        const hasValidSSE = receivedEvents.some((event) => event.startsWith('data:'));
        expect(hasValidSSE).toBe(true);
    }, 10000); // Increase timeout for streaming test
});
