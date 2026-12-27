import type { APIContext } from 'astro';
import { buildFeed } from '../lib/feed';

/* The address the Hugo site used. Existing subscribers keep it. */
export const GET = (context: APIContext) => buildFeed(context, '/index.xml');
