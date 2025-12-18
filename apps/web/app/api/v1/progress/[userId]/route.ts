import { NextRequest, NextResponse } from 'next/server';
import { getTenantFromRequest } from '@/lib/server/auth';
import { logRequest } from '@/lib/server/logger';

export async function GET(request: NextRequest, { params }: { params: Promise<{ userId: string }> }) {
    const startTime = Date.now();
    const { userId } = await params;

    try {
        const tenant = await getTenantFromRequest(request);

        // DIRECT DB ACCESS STRATEGY
        // The backend agent /v1/agents/progress returns text, not JSON.
        // We read directly from Firestore 'progress' collection.
        const { db } = await import('@/lib/server/firebase');

        if (db) {
            try {
                // Try fetching from 'progress/{userId}'
                const docRef = db.collection('progress').doc(userId);
                const docSnap = await docRef.get();

                if (docSnap.exists) {
                    const data = docSnap.data();
                    const duration = Date.now() - startTime;
                    logRequest(`/api/v1/progress/${userId}`, 'GET (DB)', 200, duration, { tenantId: tenant.tenantId });
                    return NextResponse.json(data, { status: 200 });
                } else {
                    // Start empty if not found
                    return NextResponse.json({ history: [], stats: {} }, { status: 200 });
                }
            } catch (dbError) {
                console.error('Firestore access failed:', dbError);
                // Fallthrough to backend agent or error
            }
        }

        // FALLBACK: Proxy to backend (likely to fail with text response, but kept as backup path)
        const { backendRequest } = await import('@/lib/server/api-client');
        console.warn('Falling back to backend agent for progress...');

        const backendResponse = await backendRequest(
            `/v1/agents/progress/${userId}`,
            {
                method: 'GET',
            }
        );

        // Try to parse if it looks like LLM response structure (just in case backend changes)
        // This is a best-effort mitigation
        if (backendResponse?.choices?.[0]?.message?.content) {
            try {
                const content = backendResponse.choices[0].message.content;
                // Try to extract JSON from code block if present
                const jsonMatch = content.match(/```json\n([\s\S]*?)\n```/) || content.match(/\{[\s\S]*\}/);
                if (jsonMatch) {
                    const parsed = JSON.parse(jsonMatch[1] || jsonMatch[0]);
                    return NextResponse.json(parsed, { status: 200 });
                }
            } catch (e) {
                // ignore parse error
            }
        }

        const duration = Date.now() - startTime;
        logRequest(`/api/v1/progress/${userId}`, 'GET', 200, duration, {
            tenantId: tenant.tenantId,
        });

        return NextResponse.json(backendResponse, { status: 200 });

    } catch (err: any) {
        const duration = Date.now() - startTime;
        const status = err.status || 500;
        console.error(`Progress fetch failed for user ${userId}:`, err);
        return NextResponse.json({ error: err.message }, { status });
    }
}
