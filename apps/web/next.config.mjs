import { config } from 'dotenv';
import { resolve } from 'path';

// Load environment variables from parent directory
config({ path: resolve(process.cwd(), '..', '.env') });

/** @type {import('next').NextConfig} */
const nextConfig = {
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    unoptimized: true,
  },
  serverExternalPackages: ["pino", "pino-pretty", "thread-stream"],
  // Removed: rewrites that bypassed Next.js API routes
  // All /api/v1/* requests now go through Next.js API routes for direct Firestore access
};

export default nextConfig;
