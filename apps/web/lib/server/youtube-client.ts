/**
 * YouTube API proxy client
 * Calls YouTube Data API v3 when key is available, otherwise returns mock data
 */

import type { YouTubeVideo } from './types';
import logger, { logExternalCall } from './logger';
import { cacheGet, cacheSet } from './cache';

const YOUTUBE_API_BASE = 'https://www.googleapis.com/youtube/v3';
const CACHE_TTL = 3600; // 1 hour

/**
 * Search YouTube videos
 */
export async function searchYouTubeVideos(
    query: string,
    limit: number = 10
): Promise<YouTubeVideo[]> {
    const useMock = process.env.USE_MOCK === 'true' || !process.env.YOUTUBE_API_KEY;

    if (useMock) {
        logger.info({ query, limit }, 'Using mock YouTube data');
        return getMockYouTubeVideos(query, limit);
    }

    // Check cache first
    const cacheKey = `youtube:${query}:${limit}`;
    const cached = await cacheGet<YouTubeVideo[]>(cacheKey);
    if (cached) {
        logger.info({ query, limit }, 'YouTube results from cache');
        return cached;
    }

    try {
        const startTime = Date.now();

        // Search for videos
        const searchUrl = new URL(`${YOUTUBE_API_BASE}/search`);
        searchUrl.searchParams.set('part', 'snippet');
        searchUrl.searchParams.set('type', 'video');
        searchUrl.searchParams.set('q', query);
        searchUrl.searchParams.set('maxResults', String(limit));
        searchUrl.searchParams.set('key', process.env.YOUTUBE_API_KEY!);

        const searchResponse = await fetch(searchUrl.toString());
        if (!searchResponse.ok) {
            throw new Error(`YouTube API error: ${searchResponse.status}`);
        }

        const searchData = await searchResponse.json();
        const videoIds = searchData.items.map((item: any) => item.id.videoId).join(',');

        // Get video details (including duration)
        const detailsUrl = new URL(`${YOUTUBE_API_BASE}/videos`);
        detailsUrl.searchParams.set('part', 'contentDetails,snippet');
        detailsUrl.searchParams.set('id', videoIds);
        detailsUrl.searchParams.set('key', process.env.YOUTUBE_API_KEY!);

        const detailsResponse = await fetch(detailsUrl.toString());
        if (!detailsResponse.ok) {
            throw new Error(`YouTube API error: ${detailsResponse.status}`);
        }

        const detailsData = await detailsResponse.json();

        // Map to our Video interface
        const videos: YouTubeVideo[] = detailsData.items.map((item: any) => ({
            id: item.id,
            title: item.snippet.title,
            channelTitle: item.snippet.channelTitle,
            duration: item.contentDetails.duration,
            thumbnail: item.snippet.thumbnails.medium.url,
            url: `https://www.youtube.com/watch?v=${item.id}`,
        }));

        const duration = Date.now() - startTime;
        logExternalCall('youtube', 'search', duration, true, { query, count: videos.length });

        // Cache results
        await cacheSet(cacheKey, videos, CACHE_TTL);

        return videos;
    } catch (err) {
        logger.error({ err, query }, 'YouTube API call failed, falling back to mock data');
        logExternalCall('youtube', 'search', 0, false, { query, error: String(err) });
        return getMockYouTubeVideos(query, limit);
    }
}

/**
 * Get mock YouTube videos
 */
function getMockYouTubeVideos(query: string, limit: number): YouTubeVideo[] {
    const mockVideos: YouTubeVideo[] = [
        {
            id: 'dQw4w9WgXcQ',
            title: `${query} - Complete Tutorial`,
            channelTitle: 'Tech Academy',
            duration: 'PT15M30S',
            thumbnail: 'https://i.ytimg.com/vi/dQw4w9WgXcQ/mqdefault.jpg',
            url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
        },
        {
            id: 'jNQXAC9IVRw',
            title: `Learn ${query} in 20 Minutes`,
            channelTitle: 'Code with Sarah',
            duration: 'PT20M15S',
            thumbnail: 'https://i.ytimg.com/vi/jNQXAC9IVRw/mqdefault.jpg',
            url: 'https://www.youtube.com/watch?v=jNQXAC9IVRw',
        },
        {
            id: '9bZkp7q19f0',
            title: `${query} Crash Course for Beginners`,
            channelTitle: 'Programming Hero',
            duration: 'PT45M22S',
            thumbnail: 'https://i.ytimg.com/vi/9bZkp7q19f0/mqdefault.jpg',
            url: 'https://www.youtube.com/watch?v=9bZkp7q19f0',
        },
        {
            id: '2JYT5f2isg4',
            title: `Advanced ${query} Techniques`,
            channelTitle: 'Dev Mastery',
            duration: 'PT32M40S',
            thumbnail: 'https://i.ytimg.com/vi/2JYT5f2isg4/mqdefault.jpg',
            url: 'https://www.youtube.com/watch?v=2JYT5f2isg4',
        },
        {
            id: 'kJQP7kiw5Fk',
            title: `${query} Best Practices`,
            channelTitle: 'Clean Code Channel',
            duration: 'PT18M55S',
            thumbnail: 'https://i.ytimg.com/vi/kJQP7kiw5Fk/mqdefault.jpg',
            url: 'https://www.youtube.com/watch?v=kJQP7kiw5Fk',
        },
    ];

    return mockVideos.slice(0, limit);
}

/**
 * Parse ISO 8601 duration to minutes
 */
export function parseDuration(isoDuration: string): number {
    const matches = isoDuration.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
    if (!matches) return 0;

    const hours = parseInt(matches[1] || '0', 10);
    const minutes = parseInt(matches[2] || '0', 10);
    const seconds = parseInt(matches[3] || '0', 10);

    return hours * 60 + minutes + Math.ceil(seconds / 60);
}
