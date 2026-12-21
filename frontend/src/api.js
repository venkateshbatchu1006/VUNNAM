const configuredApiUrl = (import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:4000' : '')).replace(/\/+$/, '');
const API_URL = configuredApiUrl.replace(/\/api$/i, '');

export async function request(path, options = {}) {
  const headers = { ...options.headers };
  if (!(options.body instanceof FormData)) headers['Content-Type'] = headers['Content-Type'] || 'application/json';
  let response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      credentials: 'include',
      ...options,
      headers,
    });
  } catch {
    const error = new Error('The hospital service is currently unavailable. Please try again later.');
    error.isNetworkError = true;
    throw error;
  }
  const responseBody = await response.text();
  let payload = {};
  try {
    payload = responseBody ? JSON.parse(responseBody) : {};
  } catch {
    const contentType = response.headers.get('content-type') || '';
    const plainMessage = responseBody.trim();
    if ((contentType.includes('text/plain') || contentType.includes('text/html')) && plainMessage && !plainMessage.startsWith('<')) {
      payload.message = plainMessage;
    }
  }
  if (!response.ok) {
    const message = response.status === 429
      ? 'Too many requests. Please wait 15 minutes before trying again.'
      : payload.message || 'Something went wrong. Please try again.';
    const error = new Error(message);
    error.status = response.status;
    throw error;
  }
  return payload;
}

export { API_URL };