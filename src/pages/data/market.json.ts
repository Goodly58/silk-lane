import type { APIRoute } from 'astro';
import { market } from '@/lib/data';

export const GET: APIRoute = () => new Response(JSON.stringify(market), { headers: { 'Content-Type': 'application/json' } });
