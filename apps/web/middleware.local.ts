// Optional Clerk middleware - only use if Clerk keys are configured
// For local development without Clerk, this will allow all routes

import { clerkMiddleware, createRouteMatcher } from '@clerk/nextjs/server'

// Check if Clerk is configured
const isClerkConfigured = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY && process.env.CLERK_SECRET_KEY;

const isPublicRoute = createRouteMatcher([
    '/',
    '/sign-in(.*)',
    '/sign-up(.*)',
    '/api/v1/(.*)', // All API routes are public - they have their own auth via Authorization header
])

// If Clerk is not configured, allow all routes
if (!isClerkConfigured) {
    console.log('⚠️  Clerk not configured - running in open mode (all routes accessible)')
    
    export default function middleware() {
        // Pass through all requests without authentication
        return;
    }
} else {
    console.log('✓ Clerk configured - authentication enabled')
    
    export default clerkMiddleware(async (auth, request) => {
        if (!isPublicRoute(request)) {
            await auth.protect()
        }
    })
}

export const config = {
    matcher: [
        // Skip Next.js internals and all static files
        '/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)',
        // Always run for API routes
        '/(api|trpc)(.*)',
    ],
}
