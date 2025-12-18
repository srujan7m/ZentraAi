/**
 * Health check endpoint for the frontend API
 * Also checks backend connectivity
 */

import { NextRequest, NextResponse } from 'next/server';

export async function GET(request: NextRequest) {
    const backendUrl = process.env.TEACHING_ASSISTANT_URL || process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';
    
    const health: any = {
        status: 'healthy',
        timestamp: new Date().toISOString(),
        frontend: {
            status: 'ok',
            environment: process.env.NODE_ENV,
        },
        backend: {
            url: backendUrl,
            status: 'unknown',
        },
        config: {
            hasFirebase: !!(process.env.FIREBASE_PROJECT_ID),
            hasClerk: !!(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY),
            mockMode: process.env.USE_MOCK === 'true',
        }
    };

    // Try to ping backend
    try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 3000);
        
        const response = await fetch(`${backendUrl}/health`, {
            signal: controller.signal,
            headers: { 'Authorization': 'Bearer test-key' }
        });
        
        clearTimeout(timeout);
        
        if (response.ok) {
            const data = await response.json();
            health.backend.status = 'ok';
            health.backend.version = data.version;
        } else {
            health.backend.status = 'error';
            health.backend.statusCode = response.status;
        }
    } catch (err: any) {
        health.backend.status = 'unreachable';
        health.backend.error = err.message;
        health.status = 'degraded';
    }

    return NextResponse.json(health, { 
        status: health.status === 'healthy' ? 200 : 503 
    });
}
