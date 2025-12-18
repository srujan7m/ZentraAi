
import { NextRequest, NextResponse } from 'next/server';
import { getTenantFromRequest } from '@/lib/server/auth';
import { logRequest } from '@/lib/server/logger';

export async function POST(request: NextRequest) {
    const startTime = Date.now();

    try {
        const tenant = await getTenantFromRequest(request);
        const body = await request.json();

        // Require user_id from request body
        if (!body.user_id) {
            return NextResponse.json({ error: 'user_id is required' }, { status: 400 });
        }
        const userId = body.user_id;

        // DIRECT FIRESTORE WRITE - Ensures data is where frontend reads from
        const { db } = await import('@/lib/server/firebase');

        if (db) {
            try {
                const docRef = db.collection('progress').doc(userId);
                const docSnap = await docRef.get();

                // Get existing data or create new structure
                const existingData = docSnap.exists ? docSnap.data() : { history: [], stats: {} };
                const history = existingData?.history || [];
                const stats = existingData?.stats || {};

                // Add new progress entry to history
                const newEntry = {
                    item_id: body.item_id || body.lesson_id,
                    item_type: body.item_type || 'lesson',
                    title: body.title || body.topic,
                    completed_at: new Date().toISOString(),
                    ...body
                };
                history.push(newEntry);

                // Update stats
                stats.total_completed = (stats.total_completed || 0) + 1;
                stats.last_activity = new Date().toISOString();

                // Save to Firestore
                await docRef.set({ history, stats }, { merge: true });

                console.log(`[Progress/Update] Saved progress for user ${userId}:`, newEntry.title);

                const duration = Date.now() - startTime;
                logRequest('/api/v1/progress/update', 'POST (DB)', 200, duration, { tenantId: tenant.tenantId });

                return NextResponse.json({ success: true, message: 'Progress updated' }, { status: 200 });
            } catch (dbError) {
                console.error('[Progress/Update] Firestore write failed:', dbError);
                // Fall through to backend
            }
        }

        // FALLBACK: Proxy to backend
        const { backendRequest } = await import('@/lib/server/api-client');
        console.warn('[Progress/Update] Falling back to backend...');

        const backendResponse = await backendRequest(
            '/v1/agents/progress/update',
            {
                method: 'POST',
                body: { ...body, user_id: userId },
            }
        );

        const duration = Date.now() - startTime;
        logRequest('/api/v1/progress/update', 'POST', 200, duration, {
            tenantId: tenant.tenantId,
        });

        return NextResponse.json(backendResponse, { status: 200 });

    } catch (err: any) {
        const duration = Date.now() - startTime;
        const status = err.status || 500;
        console.error("Progress update failed:", err);
        return NextResponse.json({ error: err.message }, { status });
    }
}
