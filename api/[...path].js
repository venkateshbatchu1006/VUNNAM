const maxRequestBodySize = 3 * 1024 * 1024;
const forwardedRequestHeaders = ['accept', 'authorization', 'content-type', 'cookie', 'origin', 'user-agent'];
const forwardedResponseHeaders = [
  'access-control-allow-credentials',
  'access-control-allow-origin',
  'access-control-expose-headers',
  'cache-control',
  'content-type',
  'vary',
  'www-authenticate',
  'x-ratelimit-limit',
  'x-ratelimit-remaining',
  'x-ratelimit-reset',
];

function backendOrigin() {
  const configured = process.env.API_PROXY_URL;
  if (!configured) return null;
  const url = new URL(configured);
  if (url.protocol !== 'https:' || url.pathname !== '/' || url.search || url.hash || url.username || url.password) {
    throw new Error('API_PROXY_URL must be an HTTPS origin without a path or credentials.');
  }
  return url;
}

async function requestBody(req) {
  if (['GET', 'HEAD'].includes(req.method)) return undefined;
  const contentType = req.headers['content-type'] || '';
  if (req.body !== undefined && !contentType.toLowerCase().startsWith('multipart/form-data')) {
    const body = Buffer.isBuffer(req.body)
      ? req.body
      : typeof req.body === 'string'
        ? Buffer.from(req.body)
        : Buffer.from(JSON.stringify(req.body));
    if (body.length > maxRequestBodySize) throw Object.assign(new Error('Request body is too large.'), { status: 413 });
    return body;
  }

  const chunks = [];
  let length = 0;
  for await (const chunk of req) {
    length += chunk.length;
    if (length > maxRequestBodySize) throw Object.assign(new Error('Request body is too large.'), { status: 413 });
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

function reply(res, status, message) {
  res.statusCode = status;
  res.setHeader('content-type', 'application/json; charset=utf-8');
  res.end(JSON.stringify({ message }));
}

function createProxyHandler(fetchImpl = fetch) {
  return async function proxy(req, res) {
    let origin;
    try {
      origin = backendOrigin();
    } catch {
      return reply(res, 500, 'The API proxy is not configured correctly.');
    }
    if (!origin) return reply(res, 503, 'The API proxy is not configured.');

    const incoming = new URL(req.url, 'https://vercel.invalid');
    if (!incoming.pathname.startsWith('/api/')) return reply(res, 404, 'Route not found.');
    const target = new URL(`${incoming.pathname}${incoming.search}`, origin);
    const headers = new Headers();
    for (const name of forwardedRequestHeaders) {
      const value = req.headers[name];
      if (typeof value === 'string') headers.set(name, value);
    }

    let body;
    try {
      body = await requestBody(req);
    } catch (error) {
      return reply(res, error.status || 400, error.status === 413 ? 'Request body is too large.' : 'The request could not be read.');
    }

    try {
      const response = await fetchImpl(target, {
        method: req.method,
        headers,
        body,
        redirect: 'manual',
        signal: AbortSignal.timeout(120000),
      });
      res.statusCode = response.status;
      for (const name of forwardedResponseHeaders) {
        const value = response.headers.get(name);
        if (value) res.setHeader(name, value);
      }
      const cookies = typeof response.headers.getSetCookie === 'function'
        ? response.headers.getSetCookie()
        : response.headers.get('set-cookie');
      if (cookies?.length) res.setHeader('set-cookie', cookies);
      res.end(Buffer.from(await response.arrayBuffer()));
    } catch {
      reply(res, 502, 'The hospital API is temporarily unavailable.');
    }
  };
}

module.exports = createProxyHandler();
module.exports.createProxyHandler = createProxyHandler;
