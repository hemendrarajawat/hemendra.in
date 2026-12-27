import type { APIContext } from 'astro';
import { getSearchBundle } from '../../../lib/search';

export async function getStaticPaths() {
  const { shards } = await getSearchBundle();
  return [...shards.keys()].map((shard) => ({ params: { shard } }));
}

export async function GET({ params }: APIContext) {
  const { shards } = await getSearchBundle();
  const data = shards.get(params.shard ?? '') ?? {};
  return new Response(JSON.stringify(data), {
    headers: { 'Content-Type': 'application/json' },
  });
}
