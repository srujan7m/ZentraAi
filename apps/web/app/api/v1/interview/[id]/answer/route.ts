import { NextRequest, NextResponse } from 'next/server';
import { sessionManager } from '@/lib/interview/stateMachine';
import { grokAdapter } from '@/lib/interview/grokAdapter';
import { getInterviewerPrompt } from '@/lib/interview/prompts';

export async function POST(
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

    const { transcript, confidence } = await request.json();

    if (!transcript || typeof transcript !== 'string') {
        return NextResponse.json({
            error: { message: 'transcript is required', type: 'validation_error' }
        }, { status: 400 });
    }

    // Record the answer
    session.dispatch({ type: 'ANSWER', transcript, confidence });

    // Check if interview should end
    if (session.shouldEndInterview()) {
        session.dispatch({ type: 'COMPLETE' });
        return NextResponse.json({
            status: session.getState(),
            message: 'Interview completed',
            completed: true
        });
    }

    // Generate next question
    const data = session.getSession();
    const systemPrompt = getInterviewerPrompt({
        jobRole: data.jobRole,
        skills: data.skills,
        level: data.level,
        candidateLanguage: data.candidateLanguage
    });

    try {
        const nextQuestion = await grokAdapter.generateInterviewQuestion(
            systemPrompt,
            session.getConversationHistory()
        );

        if (nextQuestion) {
            session.dispatch({ type: 'ASK_QUESTION', question: nextQuestion });
        }

        return NextResponse.json({
            status: session.getState(),
            question: nextQuestion,
            question_number: session.getQuestionCount(),
            completed: false
        });
    } catch (error) {
        console.error('LLM Error:', error);
        return NextResponse.json({
            error: {
                message: 'Failed to generate next question',
                type: 'llm_error'
            }
        }, { status: 500 });
    }
}
