interface GatewayEnv {
  WEB_API_ORIGIN: string;
}

const API_PREFIX = '/api/v1';
const ALLOWED_HEADERS = 'Authorization, Content-Type, Accept, Last-Event-ID';
const ALLOWED_METHODS = 'GET, HEAD, POST, PUT, PATCH, DELETE, OPTIONS';

function addCorsHeaders(headers: Headers): Headers {
  headers.set('Access-Control-Allow-Origin', '*');
  headers.set('Access-Control-Allow-Methods', ALLOWED_METHODS);
  headers.set('Access-Control-Allow-Headers', ALLOWED_HEADERS);
  headers.set('Access-Control-Expose-Headers', 'Content-Disposition, X-Request-Id');
  headers.set('Cache-Control', 'no-store');
  return headers;
}

function jsonResponse(body: unknown, status: number): Response {
  const headers = addCorsHeaders(new Headers({ 'Content-Type': 'application/json; charset=utf-8' }));
  return new Response(JSON.stringify(body), { status, headers });
}

export default {
  async fetch(request: Request, env: GatewayEnv): Promise<Response> {
    const incomingUrl = new URL(request.url);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: addCorsHeaders(new Headers()) });
    }

    if (incomingUrl.pathname === '/health') {
      return jsonResponse({ status: 'ok', service: 'interview-web-api-gateway' }, 200);
    }

    if (incomingUrl.pathname !== API_PREFIX && !incomingUrl.pathname.startsWith(`${API_PREFIX}/`)) {
      return jsonResponse({ message: 'Not found' }, 404);
    }

    let upstreamUrl: URL;
    try {
      upstreamUrl = new URL(env.WEB_API_ORIGIN);
      if (upstreamUrl.protocol !== 'https:') throw new Error('HTTPS origin required');
    } catch {
      return jsonResponse({ message: 'The shared API gateway is misconfigured.' }, 500);
    }

    upstreamUrl.pathname = `${API_PREFIX}${incomingUrl.pathname.slice(API_PREFIX.length)}`;
    upstreamUrl.search = incomingUrl.search;

    const headers = new Headers(request.headers);
    headers.delete('host');
    headers.delete('origin');
    headers.delete('content-length');
    headers.delete('cookie');

    const init: RequestInit = {
      method: request.method,
      headers,
      redirect: 'manual',
      cache: 'no-store',
      signal: AbortSignal.timeout(15_000),
    };
    if (request.method !== 'GET' && request.method !== 'HEAD') init.body = request.body;

    try {
      const upstream = await fetch(new Request(upstreamUrl, init));
      const responseHeaders = addCorsHeaders(new Headers(upstream.headers));
      return new Response(upstream.body, {
        status: upstream.status,
        statusText: upstream.statusText,
        headers: responseHeaders,
      });
    } catch {
      return jsonResponse({ message: 'The shared API is temporarily unavailable.' }, 502);
    }
  },
};
