import { ChatMessage, ChatCompletionResponse, ChatCompletionChunk } from './types';

export interface GrokRequest {
    model: string;
    messages: ChatMessage[];
    stream?: boolean;
    temperature?: number;
    max_tokens?: number;
}

export interface GrokStreamCallback {
    onChunk: (chunk: ChatCompletionChunk) => void;
    onError: (error: Error) => void;
    onComplete: () => void;
}

/**
 * Grok LLM Adapter
 * Converts OpenAI-style requests to Groq format and handles streaming responses
 */
export class GrokAdapter {
    private baseUrl: string;
    private apiKey: string;

    constructor() {
        // Use env var or default to Groq
        this.baseUrl = process.env.GROQ_BASE_URL || 'https://api.groq.com/openai/v1';
        this.apiKey = process.env.GROQ_API_KEY || '';

        if (!this.apiKey) {
            console.warn('GROQ_API_KEY is not set in environment variables');
        }
    }

    /**
     * Non-streaming chat completion
     */
    async chatCompletion(request: GrokRequest): Promise<ChatCompletionResponse> {
        if (!this.apiKey) throw new Error('GROQ_API_KEY is missing');

        const response = await fetch(`${this.baseUrl}/chat/completions`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${this.apiKey}`
            },
            body: JSON.stringify({
                model: request.model || 'llama-3.1-8b-instant',
                messages: request.messages,
                temperature: request.temperature ?? 0.7,
                max_tokens: request.max_tokens ?? 1024,
                stream: false
            })
        });

        if (!response.ok) {
            const error = await response.text();
            throw new Error(`Grok API error: ${response.status} - ${error}`);
        }

        const data = await response.json() as ChatCompletionResponse;
        return data;
    }

    /**
     * Generate interview question based on context
     */
    async generateInterviewQuestion(
        systemPrompt: string,
        conversationHistory: ChatMessage[]
    ): Promise<string> {
        const messages: ChatMessage[] = [
            { role: 'system', content: systemPrompt },
            ...conversationHistory
        ];

        const response = await this.chatCompletion({ model: 'llama-3.1-8b-instant', messages });
        return response.choices[0]?.message?.content || '';
    }

    /**
     * Score an interview based on transcript
     */
    async scoreInterview(
        scoringPrompt: string,
        transcript: string
    ): Promise<{
        scores: Record<string, number>;
        overall: number;
        confidence: number;
        rationale: string;
        strengths: string[];
        weaknesses: string[];
        recommendations: {
            technicalSkills: string;
            communication: string;
            problemSolving: string;
            nextSteps: string;
        };
    }> {
        const messages: ChatMessage[] = [
            { role: 'system', content: scoringPrompt },
            { role: 'user', content: transcript }
        ];

        const response = await this.chatCompletion({
            model: 'llama-3.1-8b-instant',
            messages,
            temperature: 0.3 // Lower temperature for more consistent scoring
        });

        const content = response.choices[0]?.message?.content || '{}';

        try {
            // Try to parse JSON from the response
            const jsonMatch = content.match(/\{[\s\S]*\}/);
            if (jsonMatch) {
                return JSON.parse(jsonMatch[0]);
            }
            throw new Error('No valid JSON found in response');
        } catch (error) {
            console.error('Failed to parse scoring response:', content);
            return {
                scores: {
                    technicalKnowledge: 0,
                    communicationClarity: 0,
                    problemSolving: 0,
                    confidence: 0
                },
                overall: 0,
                confidence: 0,
                rationale: 'Failed to parse scoring response',
                strengths: [],
                weaknesses: [],
                recommendations: {
                    technicalSkills: 'Could not generate recommendations',
                    communication: 'Could not generate recommendations',
                    problemSolving: 'Could not generate recommendations',
                    nextSteps: 'Please try again'
                }
            };
        }
    }
}

// Singleton instance
export const grokAdapter = new GrokAdapter();
