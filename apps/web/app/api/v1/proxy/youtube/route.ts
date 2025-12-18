/**
 * GET /api/v1/proxy/youtube
 * Server-side proxy for YouTube Data API
 */

import { NextRequest, NextResponse } from 'next/server';
import type { YouTubeProxyResponse } from '@/lib/server/types';
import { getTenantFromRequest } from '@/lib/server/auth';
import { searchYouTubeVideos } from '@/lib/server/youtube-client';
import logger, { logRequest } from '@/lib/server/logger';

export async function GET(request: NextRequest) {
    const startTime = Date.now();

    try {
        // Authenticate request
        const tenant = await getTenantFromRequest(request);

        // Get query parameters
        const { searchParams } = new URL(request.url);
        const query = searchParams.get('q');
        const limitParam = searchParams.get('limit');
        const limit = limitParam ? parseInt(limitParam, 10) : 10;

        if (!query || query.trim().length === 0) {
            return NextResponse.json(
                { error: 'Query parameter "q" is required' },
                { status: 400 }
            );
        }

        logger.info({ tenantId: tenant.tenantId, query, limit }, 'YouTube proxy request received');

        // Call YouTube client (handles mock mode automatically)
        const videos = await searchYouTubeVideos(query, limit);

        const response: YouTubeProxyResponse = {
            videos,
            metadata: {
                query,
                totalResults: videos.length,
            },
        };

        const duration = Date.now() - startTime;
        logRequest('/api/v1/proxy/youtube', 'GET', 200, duration, {
            tenantId: tenant.tenantId,
            count: videos.length,
        });

        return NextResponse.json(response, { status: 200 });
    } catch (err: any) {
        const duration = Date.now() - startTime;
        const status = err.status || 500;

        logger.error({ err, status }, 'YouTube proxy request failed');
        logRequest('/api/v1/proxy/youtube', 'GET', status, duration, { error: err.message });

        return NextResponse.json(
            {
                error: err.message || 'Internal server error',
            },
            { status }
        );
    }
}
