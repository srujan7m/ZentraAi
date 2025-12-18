import { NextRequest, NextResponse } from 'next/server';
import { sessionManager } from '@/lib/interview/stateMachine';
import { grokAdapter } from '@/lib/interview/grokAdapter';
import { getScoringPrompt } from '@/lib/interview/prompts';

export async function GET(
    request: NextRequest,
    context: { params: Promise<{ id: string }> }
) {
    const { id } = await context.params;
    const session = sessionManager.get(id);

    if (!session) {
        return NextResponse.json({
            error: { message: 'Interview session not found', type: 'not_found_error' }
        }, { status: 404 });
    }

    const state = session.getState();
    if (state !== 'completed' && state !== 'scored') {
        return NextResponse.json({
            error: {
                message: 'Interview must be completed before scoring',
                type: 'state_error'
            }
        }, { status: 400 });
    }

    try {
        const transcript = session.getTranscriptText();
        const scoringPrompt = getScoringPrompt();

        const result = await grokAdapter.scoreInterview(scoringPrompt, transcript);

        session.dispatch({ type: 'SCORE' });

        return NextResponse.json({
            session_id: session.getSessionId(),
            ...result,
            scored_at: session.getSession().scoredAt
        });
    } catch (error) {
        console.error('Scoring Error:', error);
        return NextResponse.json({
            error: {
                message: 'Failed to generate score',
                type: 'scoring_error'
            }
        }, { status: 500 });
    }
}
