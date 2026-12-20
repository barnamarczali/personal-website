import { createClient } from 'redis';
import { NextResponse } from 'next/server';
import {
  AppleMusicAuthError,
  fetchShelfAlbums,
  isAppleMusicConfigured,
  type ShelfRecord,
} from '@/lib/apple-music';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const redis = createClient({ url: process.env.REDIS_URL });
redis.on('error', (err) => console.error('Redis Client Error', err));

let connectPromise: Promise<unknown> | null = null;
async function connectRedis() {
  if (redis.isOpen) return;
  if (!connectPromise) {
    connectPromise = redis.connect().catch((error) => {
      connectPromise = null;
      throw error;
    });
  }
  await connectPromise;
}

const APPLE_USER_TOKEN_KEY = 'apple-music:user-token';
const SHELF_CACHE_KEY = 'music:shelf';
// Listening habits move slowly; six hours keeps Apple calls rare.
const SHELF_CACHE_TTL_SECONDS = 6 * 60 * 60;

/**
 * The albums for the record shelf on /music: what is on heavy rotation in
 * Apple Music, topped up with recently played albums. An empty list means
 * Apple is not configured, not connected, or failing; the page then shows
 * the playlists on their own.
 */
export async function GET() {
  let albums: ShelfRecord[] = [];
  try {
    if (isAppleMusicConfigured()) {
      await connectRedis();
      const cached = await redis.get(SHELF_CACHE_KEY);
      if (cached) {
        albums = JSON.parse(cached) as ShelfRecord[];
      } else {
        const userToken = await redis.get(APPLE_USER_TOKEN_KEY);
        if (userToken) {
          albums = await fetchShelfAlbums(userToken);
          if (albums.length > 0) {
            await redis.set(SHELF_CACHE_KEY, JSON.stringify(albums), { EX: SHELF_CACHE_TTL_SECONDS });
          }
        }
      }
    }
  } catch (error) {
    if (error instanceof AppleMusicAuthError) {
      console.error('Apple Music user token rejected while building the shelf');
    } else {
      console.error('Record shelf lookup failed:', error);
    }
  }
  return NextResponse.json({ albums });
}
