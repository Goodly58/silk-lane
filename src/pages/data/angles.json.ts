import type { APIRoute } from 'astro';
import { angleIndex } from '@/features/compare/angles';
import { photos } from '@/lib/data';

export const GET: APIRoute = () => new Response(JSON.stringify(angleIndex(photos)), { headers: { 'Content-Type': 'application/json' } });
