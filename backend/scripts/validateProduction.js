import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
const backendDirectory = path.resolve(scriptDirectory, '..');
const bodyLimit = 2 * 1024 * 1024;
const privateField = /patient|appointment|contact|phone|email|password|token|message/i;
const publicFields = {
  departments: new Set(['_id', 'name', 'description', 'isActive', 'createdAt', 'updatedAt']),
  doctors: new Set(['_id', 'name', 'qualification', 'department', 'timings', 'photoUrl', 'isPlaceholder', 'isActive', 'createdAt', 'updatedAt']),
};
const results = [];

function originFrom(value, name) {
  if (!value) throw new Error(`${name} is required.`);
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new Error(`${name} must be an absolute HTTPS origin.`);
  }
  if (url.protocol !== 'https:' || url.pathname !== '/' || url.search || url.hash || url.username || url.password) {
    throw new Error(`${name} must be an HTTPS origin without a path, query, or credentials.`);
  }
  return url;
}

function check(condition, message) {
  if (!condition) throw new Error(message);
}

export function isWithinCookieDomain(hostname, cookieDomain) {
  const host = hostname.toLowerCase();
  const domain = cookieDomain.toLowerCase().replace(/^\./, '');
  return host === domain || host.endsWith(`.${domain}`);
}

export function browserApiOrigin(value, siteUrl) {
  if (!value) throw new Error('VITE_API_URL is required; use /api for the same-origin Vercel proxy.');
  let url;
  try {
    url = new URL(value, siteUrl);
  } catch {
    throw new Error('VITE_API_URL must be an HTTPS API origin or the /api proxy path.');
  }
  if (url.protocol !== 'https:' || !['/', '/api'].includes(url.pathname) || url.search || url.hash || url.username || url.password) {
    throw new Error('VITE_API_URL must be an HTTPS API origin or the /api proxy path.');
  }
  return url.origin;
}

export function validateDirectoryPayload(payload, collectionName) {
  const allowedFields = publicFields[collectionName];
  if (!allowedFields) throw new Error(`Unknown public collection: ${collectionName}.`);
  const payloadFields = Object.keys(payload || {});
  if (payloadFields.length !== 1 || payloadFields[0] !== collectionName) {
    throw new Error(`The ${collectionName} response has an unexpected shape.`);
  }
  const collection = payload?.[collectionName];
  if (!Array.isArray(collection)) throw new Error(`The ${collectionName} response must contain an array.`);

  for (const record of collection) {
    if (!record || typeof record !== 'object' || Array.isArray(record)) {
      throw new Error(`The ${collectionName} response contains a malformed record.`);
    }
    for (const [key, value] of Object.entries(record)) {
      if (!allowedFields.has(key) || privateField.test(key) || (value !== null && typeof value === 'object')) {
        throw new Error('A public directory response contains an unexpected or private-data field.');
      }
    }
  }
  return collection.length;
}

async function fetchText(url, label, headers = {}) {
  let response;
  try {
    response = await fetch(url, {
      method: 'GET',
      headers,
      redirect: 'follow',
      signal: AbortSignal.timeout(10000),
    });
  } catch (error) {
    throw new Error(`${label} request failed (${error.name || 'network error'}).`);
  }
  const finalUrl = new URL(response.url);
  const expectedOrigin = new URL(url).origin;
  check(finalUrl.origin === expectedOrigin, `${label} redirected to an unexpected origin.`);
  const contentLength = Number(response.headers.get('content-length') || 0);
  check(contentLength <= bodyLimit, `${label} response exceeded the size limit.`);
  const text = await response.text();
  check(Buffer.byteLength(text) <= bodyLimit, `${label} response exceeded the size limit.`);
  return { response, text };
}

async function fetchJson(url, label, origin) {
  const headers = origin ? { Origin: origin } : {};
  const { response, text } = await fetchText(url, label, headers);
  check(response.status === 200, `${label} returned HTTP ${response.status}, expected 200.`);
  check((response.headers.get('content-type') || '').includes('application/json'), `${label} did not return JSON.`);
  let payload;
  try {
    payload = JSON.parse(text);
  } catch {
    throw new Error(`${label} returned invalid JSON.`);
  }
  return { payload, response };
}

async function record(name, operation) {
  try {
    const detail = await operation();
    results.push({ name, passed: true, detail: detail || '' });
  } catch (error) {
    results.push({ name, passed: false, detail: error.message });
  }
}

async function checkSecuritySourcePolicy() {
  const authSource = await readFile(path.join(backendDirectory, 'routes', 'auth.js'), 'utf8');
  check(/httpOnly:\s*true/.test(authSource), 'Auth cookie is not HttpOnly.');
  check(/sameSite:\s*['"]strict['"]/.test(authSource), 'Auth cookie must remain SameSite=Strict.');
  check(/secure:\s*process\.env\.NODE_ENV\s*===\s*['"]production['"]/.test(authSource), 'Auth cookie is not Secure in production.');
  const serverSource = await readFile(path.join(backendDirectory, 'server.js'), 'utf8');
  const dataStoreSource = await readFile(path.join(backendDirectory, 'storage', 'dataStore.js'), 'utf8');
  check(/JWT_SECRET\.length\s*<\s*32/.test(serverSource), 'Production JWT secret length guard is missing.');
  check(/clientUrl\.protocol\s*!==\s*['"]https:['"]/.test(serverSource), 'Production HTTPS client-origin guard is missing.');
  check(!/console\.error\(\s*error\s*\)/.test(serverSource), 'Server must not log raw request or startup errors.');
  check(/app\.get\(\[['"]\/health['"],\s*['"]\/api\/health['"]\]/.test(serverSource),
    'Both health-check routes must be registered.');
  check(/await dataStore\.health\(\)/.test(serverSource), 'Health check does not verify data-store availability.');
  check(/app\.listen\(port,\s*['"]0\.0\.0\.0['"]\)/.test(serverSource), 'The server must bind to 0.0.0.0.');
  check(/DATABASE_URL must be configured in production/.test(dataStoreSource), 'Production must require PostgreSQL storage.');
  return 'source policy preserves secure cookies, PostgreSQL production storage, health checks, and safe logging';
}

async function checkInternalLinks(siteUrl, html) {
  const hrefs = [...html.matchAll(/\bhref\s*=\s*(?:"([^"]*)"|'([^']*)')/gi)]
    .map((match) => match[1] || match[2])
    .filter(Boolean);
  const urls = new Set();
  for (const href of hrefs) {
    let target;
    try {
      target = new URL(href, siteUrl);
    } catch {
      continue;
    }
    if (target.origin === siteUrl.origin && ['http:', 'https:'].includes(target.protocol)) {
      urls.add(`${target.origin}${target.pathname}${target.search}`);
    }
  }
  for (const target of urls) {
    const { response } = await fetchText(target, `Internal link ${new URL(target).pathname}`);
    check(response.status >= 200 && response.status < 400, `Internal link ${new URL(target).pathname} returned HTTP ${response.status}.`);
  }
  return `checked ${urls.size} same-origin links with GET requests`;
}

async function main() {
  const siteUrl = originFrom(process.env.SITE_URL, 'SITE_URL');
  const apiUrl = originFrom(process.env.API_URL, 'API_URL');
  const publicApiUrl = originFrom(process.env.PUBLIC_API_URL, 'PUBLIC_API_URL');
  const clientUrl = originFrom(process.env.CLIENT_URL, 'CLIENT_URL');
  const viteApiOrigin = browserApiOrigin(process.env.VITE_API_URL, siteUrl);
  const cookieSiteDomain = process.env.COOKIE_SITE_DOMAIN;

  await record('Configured origins', async () => {
    check(clientUrl.origin === siteUrl.origin, 'CLIENT_URL must match the public site origin.');
    check(viteApiOrigin === apiUrl.origin, 'VITE_API_URL must resolve to the browser API origin.');
    if (apiUrl.origin !== siteUrl.origin) {
      check(publicApiUrl.origin === apiUrl.origin, 'PUBLIC_API_URL must match the browser API origin when using direct API hosting.');
      check(cookieSiteDomain, 'Set COOKIE_SITE_DOMAIN to the owned registrable domain for cross-origin cookie validation.');
      check(isWithinCookieDomain(siteUrl.hostname, cookieSiteDomain) && isWithinCookieDomain(apiUrl.hostname, cookieSiteDomain),
        'The site and API hosts are not both under COOKIE_SITE_DOMAIN; SameSite=Strict authentication will not work.');
    }
    return apiUrl.origin === siteUrl.origin
      ? 'HTTPS origins are consistent; browser API requests use the same-origin proxy'
      : 'HTTPS origins are consistent; direct API cookie host relationship is compatible';
  });

  await record('Authentication and logging policy', checkSecuritySourcePolicy);

  let homepageHtml = '';
  await record('Homepage', async () => {
    const { response, text } = await fetchText(siteUrl, 'Homepage');
    check(response.status === 200, `Homepage returned HTTP ${response.status}, expected 200.`);
    check(/<title>\s*VUNNAM HOSPITAL\s*[–-]\s*PIDUGURALLA\s*\|\s*Official Website\s*<\/title>/i.test(text),
      'Homepage title does not match the official brand.');
    homepageHtml = text;
    return 'HTTP 200 and official title';
  });

  if (homepageHtml) {
    await record('Same-origin links', () => checkInternalLinks(siteUrl, homepageHtml));
  }

  const apiOrigin = apiUrl.origin;
  const corsHeaders = { Origin: clientUrl.origin };
  await record('Render backend health and database', async () => {
    const { payload, response } = await fetchJson(`${publicApiUrl.origin}/health`, 'Render health', clientUrl.origin);
    check(payload.status === 'ok', 'Render health response did not contain status=ok.');
    check(response.headers.get('access-control-allow-origin') === clientUrl.origin, 'Render health response has an incorrect CORS origin.');
    check(response.headers.get('access-control-allow-credentials') === 'true', 'Render health response does not allow credentials.');
    return 'HTTP 200 JSON from the Render service; exact CORS origin and database availability checked';
  });

  await record('API health and CORS', async () => {
    const { payload, response } = await fetchJson(`${apiOrigin}/api/health`, 'API health', clientUrl.origin);
    check(payload.status === 'ok', 'Health response did not contain status=ok.');
    if (apiOrigin !== siteUrl.origin) {
      check(response.headers.get('access-control-allow-origin') === clientUrl.origin, 'Health response has an incorrect CORS origin.');
      check(response.headers.get('access-control-allow-credentials') === 'true', 'Health response does not allow credentials.');
    }
    return 'HTTP 200 JSON; exact CORS origin and credentials checked where cross-origin';
  });

  for (const [label, collectionName] of [['Departments', 'departments'], ['Doctors', 'doctors']]) {
    await record(`${label} API`, async () => {
      const { payload, response } = await fetchJson(`${apiOrigin}/api/${collectionName.toLowerCase()}`, `${label} API`, clientUrl.origin);
      if (apiOrigin !== siteUrl.origin) {
        check(response.headers.get('access-control-allow-origin') === clientUrl.origin, `${label} response has an incorrect CORS origin.`);
        check(response.headers.get('access-control-allow-credentials') === 'true', `${label} response does not allow credentials.`);
      }
      const count = validateDirectoryPayload(payload, collectionName.toLowerCase());
      check(count > 0, `${label} API returned an empty directory.`);
      return `HTTP 200 JSON; ${count} public records; private-field scan passed`;
    });
  }

  await record('Unauthenticated admin guard', async () => {
    const { response } = await fetchText(`${apiOrigin}/api/auth/profile`, 'Admin profile', corsHeaders);
    check(response.status === 401, `Unauthenticated admin profile returned HTTP ${response.status}, expected 401.`);
    return 'read-only request rejected with HTTP 401; no login or appointment was submitted';
  });

  for (const result of results) {
    console.log(`${result.passed ? 'PASS' : 'FAIL'} ${result.name}${result.detail ? `: ${result.detail}` : ''}`);
  }
  console.log('NOTE Browser JavaScript console errors require a separate browser run; this script performs GET requests only.');
  if (results.some((result) => !result.passed)) process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch((error) => {
    console.error(`Production validation could not start: ${error.message}`);
    process.exitCode = 1;
  });
}
