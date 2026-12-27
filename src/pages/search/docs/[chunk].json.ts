import type { APIContext } from 'astro';
import { getSearchBundle } from '../../../lib/search';

export async function getStaticPaths() {
  const { chunks } = await getSearchBundle();
  return [...chunks.keys()].map((chunk) => ({ params: { chunk: String(chunk) } }));
}

export async function GET({ params }: APIContext) {
  const { chunks } = await getSearchBundle();
  const data = chunks.get(Number(params.chunk)) ?? {};
  return new Response(JSON.stringify(data), {
    headers: { 'Content-Type': 'application/json' },
  });
}
