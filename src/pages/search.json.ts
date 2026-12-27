import { getSearchBundle } from '../lib/search';

export async function GET() {
  const { meta } = await getSearchBundle();
  return new Response(JSON.stringify(meta), {
    headers: { 'Content-Type': 'application/json' },
  });
}
