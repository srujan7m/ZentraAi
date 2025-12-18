/**
 * Tests for badge signing and verification
 */

import { signBadge, verifyBadge, generateBadgeId } from '@/lib/server/signer';
import { NextRequest } from 'next/server';
import { POST } from '@/app/api/v1/agents/badge/route';
import { GET } from '@/app/api/v1/badge/verify/route';
import { cacheSet } from '@/lib/server/cache';

describe('Badge signing and verification', () => {
    describe('signBadge and verifyBadge', () => {
        it('should sign and verify a badge correctly', () => {
            const payload = {
                userId: 'user123',
                achievement: 'First Lesson',
                timestamp: new Date().toISOString(),
            };

            const signature = signBadge(payload);
            expect(signature).toBeTruthy();
            expect(typeof signature).toBe('string');

            const isValid = verifyBadge(payload, signature);
            expect(isValid).toBe(true);
        });

        it('should fail verification with wrong signature', () => {
            const payload = {
                userId: 'user123',
                achievement: 'First Lesson',
                timestamp: new Date().toISOString(),
            };

            const isValid = verifyBadge(payload, 'invalid-signature');
            expect(isValid).toBe(false);
        });

        it('should fail verification with modified payload', () => {
            const payload = {
                userId: 'user123',
                achievement: 'First Lesson',
                timestamp: new Date().toISOString(),
            };

            const signature = signBadge(payload);

            // Modify payload
            const modifiedPayload = { ...payload, userId: 'user456' };

            const isValid = verifyBadge(modifiedPayload, signature);
            expect(isValid).toBe(false);
        });

        it('should generate unique badge IDs', () => {
            const id1 = generateBadgeId();
            const id2 = generateBadgeId();

            expect(id1).toBeTruthy();
            expect(id2).toBeTruthy();
            expect(id1).not.toBe(id2);
            expect(id1).toMatch(/^badge_\d+_[a-f0-9]+$/);
        });
    });

    describe('/api/v1/agents/badge', () => {
        it('should create and sign a badge with valid auth', async () => {
            const request = new NextRequest('http://localhost:3000/api/v1/agents/badge', {
                method: 'POST',
                headers: {
                    'Authorization': 'Bearer test-key',
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    userId: 'user123',
                    achievement: 'Module Completed',
                    metadata: { module: 'React Essentials' },
                }),
            });

            const response = await POST(request);
            const data = await response.json();

            expect(response.status).toBe(200);
            expect(data).toHaveProperty('badgeId');
            expect(data).toHaveProperty('signature');
            expect(data).toHaveProperty('badgeUrl');
            expect(data).toHaveProperty('metadata');
            expect(data.metadata.userId).toBe('user123');
            expect(data.metadata.achievement).toBe('Module Completed');
        });

        it('should return 400 if userId is missing', async () => {
            const request = new NextRequest('http://localhost:3000/api/v1/agents/badge', {
                method: 'POST',
                headers: {
                    'Authorization': 'Bearer test-key',
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    achievement: 'Module Completed',
                }),
            });

            const response = await POST(request);
            expect(response.status).toBe(400);
        });
    });

    describe('/api/v1/badge/verify', () => {
        it('should verify a valid badge', async () => {
            // Create a badge first
            const badgePayload = {
                badgeId: 'badge_test_123',
                userId: 'user123',
                achievement: 'Test Achievement',
                timestamp: new Date().toISOString(),
            };

            const signature = signBadge(badgePayload);

            // Store in cache
            await cacheSet(`badge:${badgePayload.badgeId}`, badgePayload, 3600);

            // Verify
            const request = new NextRequest(
                `http://localhost:3000/api/v1/badge/verify?badgeId=${badgePayload.badgeId}&signature=${encodeURIComponent(signature)}`
            );

            const response = await GET(request);
            const data = await response.json();

            expect(response.status).toBe(200);
            expect(data.valid).toBe(true);
            expect(data.badge).toBeTruthy();
            expect(data.badge.userId).toBe('user123');
        });

        it('should return 404 for non-existent badge', async () => {
            const request = new NextRequest(
                'http://localhost:3000/api/v1/badge/verify?badgeId=nonexistent&signature=invalid'
            );

            const response = await GET(request);
            const data = await response.json();

            expect(response.status).toBe(404);
            expect(data.valid).toBe(false);
        });
    });
});
