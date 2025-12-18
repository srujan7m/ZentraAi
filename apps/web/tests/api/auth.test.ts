/**
 * Tests for authentication middleware
 */

import { NextRequest } from 'next/server';
import { getTenantFromRequest, checkRateLimit } from '@/lib/server/auth';

describe('Authentication middleware', () => {
    describe('getTenantFromRequest', () => {
        it('should reject request without authorization header', async () => {
            const request = new NextRequest('http://localhost:3000/api/test');

            await expect(getTenantFromRequest(request)).rejects.toThrow('Missing authorization header');
        });

        it('should reject request with invalid token format', async () => {
            const request = new NextRequest('http://localhost:3000/api/test', {
                headers: {
                    'Authorization': 'InvalidFormat',
                },
            });

            await expect(getTenantFromRequest(request)).rejects.toThrow();
        });

        it('should reject request with invalid API key', async () => {
            const request = new NextRequest('http://localhost:3000/api/test', {
                headers: {
                    'Authorization': 'Bearer invalid-key',
                },
            });

            await expect(getTenantFromRequest(request)).rejects.toThrow('Invalid authorization token');
        });

        it('should accept request with valid API key', async () => {
            const request = new NextRequest('http://localhost:3000/api/test', {
                headers: {
                    'Authorization': 'Bearer test-key',
                },
            });

            const tenant = await getTenantFromRequest(request);

            expect(tenant).toBeTruthy();
            expect(tenant.tenantId).toBe('demo-tenant');
            expect(tenant.plan).toBe('pro');
            expect(tenant.quota).toHaveProperty('requestsPerHour');
        });
    });

    describe('checkRateLimit', () => {
        it('should not rate limit first request', async () => {
            const tenantId = `test-tenant-${Date.now()}`;
            const limited = await checkRateLimit(tenantId, 100);

            expect(limited).toBe(false);
        });

        it('should rate limit after exceeding quota', async () => {
            const tenantId = `test-tenant-${Date.now()}-limit`;

            // Make requests up to limit
            for (let i = 0; i < 10; i++) {
                await checkRateLimit(tenantId, 10);
            }

            // Next request should be rate limited
            const limited = await checkRateLimit(tenantId, 10);
            expect(limited).toBe(true);
        });
    });
});
