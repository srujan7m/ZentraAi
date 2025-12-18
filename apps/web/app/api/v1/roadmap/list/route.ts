import { NextRequest, NextResponse } from 'next/server';
import { backendRequest, BackendAPIError } from '@/lib/server/api-client';

export async function GET(request: NextRequest) {
    try {
        const { searchParams } = new URL(request.url);
        const userId = searchParams.get('userId');

        if (!userId) {
            console.log('[Roadmap/List] No userId provided, returning empty array');
            return NextResponse.json({ roadmaps: [] }, { status: 200 });
        }

        console.log(`[Roadmap/List] Request for userId: ${userId}`);

        // DIRECT FIRESTORE ACCESS - Bypasses backend for reliability
        const { db } = await import('@/lib/server/firebase');

        if (db) {
            try {
                const snapshot = await db.collection('roadmaps')
                    .where('userId', '==', userId)
                    .get();

                const roadmaps = snapshot.docs.map(doc => ({
                    id: doc.id,
                    ...doc.data()
                }));

                // Sort by createdAt descending (in-memory)
                roadmaps.sort((a: any, b: any) => {
                    const dateA = a.createdAt || '';
                    const dateB = b.createdAt || '';
                    return dateB.localeCompare(dateA);
                });

                console.log(`[Roadmap/List] Direct DB: Found ${roadmaps.length} roadmaps for user ${userId}`);
                return NextResponse.json({ roadmaps }, { status: 200 });
            } catch (dbError) {
                console.error('[Roadmap/List] Firestore failed, falling back to backend:', dbError);
            }
        }

        // FALLBACK: Proxy to backend
        const data = await backendRequest(`/v1/agents/roadmap/list?userId=${userId}`, {
            method: 'GET'
        });

        return NextResponse.json(data, { status: 200 });
    } catch (error: any) {
        console.error('Error fetching roadmaps:', error);

        if (error instanceof BackendAPIError) {
            return NextResponse.json(
                { error: error.message },
                { status: error.status }
            );
        }

        return NextResponse.json(
            { error: 'Failed to fetch roadmaps' },
            { status: 500 }
        );
    }
}
