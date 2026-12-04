const previewHost = 'p2tech-meta-preview.power-to-tech-ai-company.pages.dev';

export function onRequest(context) {
  const url = new URL(context.request.url);
  const headers = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' };
  if (url.hostname !== previewHost) return new Response(null, { status: 404, headers });
  if (context.request.method === 'GET' && url.pathname === '/p2tech-preview-status') {
    return Response.json({ name: 'p2tech-meta-preview', exposure: 'test-only' }, { headers });
  }
  if (/^\/api\/ops\/meta\/(post|reel|instagram)$/.test(url.pathname)) return context.next();
  return new Response(null, { status: 404, headers });
}
