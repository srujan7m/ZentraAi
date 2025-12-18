// Jest setup file
// This runs before each test suite

// Set test environment variables
process.env.USE_MOCK = 'true';
process.env.NEXT_PUBLIC_USE_MOCK = 'true';
process.env.BACKEND_API_KEY = 'test-key';
process.env.BADGE_SIGNING_SECRET = 'test-signing-secret';
process.env.APP_ORIGIN = 'http://localhost:3000';

// Mock console methods to reduce noise in tests
global.console = {
    ...console,
    log: jest.fn(),
    debug: jest.fn(),
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
};
