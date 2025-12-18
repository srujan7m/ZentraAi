/**
 * POST /api/v1/agents/doubt-assistant/stream
 * SSE streaming doubt resolution endpoint
 */

import { NextRequest } from 'next/server';
import type { DoubtAssistantRequest } from '@/lib/server/types';
import { getTenantFromRequest } from '@/lib/server/auth';
import { mockDoubtAssistantStream } from '@/lib/server/streaming';
import { getSSEHeaders, createSSEStream } from '@/lib/server/streaming';
import logger, { logRequest } from '@/lib/server/logger';

export async function POST(request: NextRequest) {
    const startTime = Date.now();

    try {
        // Authenticate request
        const tenant = await getTenantFromRequest(request);

        // Parse request body
        const body: DoubtAssistantRequest = await request.json();
        const { messages, contextIds, use_rag = false } = body;

        if (!messages || messages.length === 0) {
            return new Response(
                JSON.stringify({ error: 'Messages array is required' }),
                {
                    status: 400,
                    headers: { 'Content-Type': 'application/json' },
                }
            );
        }

        const lastMessage = messages[messages.length - 1];
        logger.info(
            { tenantId: tenant.tenantId, messageCount: messages.length, use_rag },
            'Doubt assistant stream request received'
        );

        // Create SSE stream
        const generator = mockDoubtAssistantStream(lastMessage.content);
        const stream = createSSEStream(generator);

        // Log request after stream starts
        const duration = Date.now() - startTime;
        logRequest('/api/v1/agents/doubt-assistant/stream', 'POST', 200, duration, {
            tenantId: tenant.tenantId,
            streaming: true,
        });

        return new Response(stream, {
            status: 200,
            headers: getSSEHeaders(),
        });
    } catch (err: any) {
        const duration = Date.now() - startTime;
        const status = err.status || 500;

        logger.error({ err, status }, 'Doubt assistant stream request failed');
        logRequest('/api/v1/agents/doubt-assistant/stream', 'POST', status, duration, {
            error: err.message,
        });

        return new Response(
            JSON.stringify({ error: err.message || 'Internal server error' }),
            {
                status,
                headers: { 'Content-Type': 'application/json' },
            }
        );
    }
}
