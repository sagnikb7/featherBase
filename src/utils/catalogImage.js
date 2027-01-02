import { CONSTANTS } from '#constants/common.js';

const imageDirectory = new URL(`${CONSTANTS.cdn.IMAGES_BASE}/`);
const aviCommonsOrigin = new URL(CONSTANTS.avicommons.IMAGES_BASE).origin;
const aviCommonsPathRe = /^\/[a-z0-9]+-[a-z0-9]+-(?:160|240|320|480|900)\.jpg$/i;
const supportedTypes = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif']);
const maxImageBytes = 8 * 1024 * 1024;

export function isCatalogImage(url) {
  if (url.username || url.password || url.search || url.hash) return false;

  if (url.origin === aviCommonsOrigin) {
    return aviCommonsPathRe.test(url.pathname);
  }

  const filename = url.pathname.slice(imageDirectory.pathname.length);
  return url.origin === imageDirectory.origin
    && url.pathname.startsWith(imageDirectory.pathname)
    && /^[^/]+\.(?:jpe?g|png|webp|gif|avif)$/i.test(filename)
    && !/%(?:2f|5c|25)/i.test(filename);
}

async function readImageBody(body) {
  const chunks = [];
  let length = 0;
  for await (const chunk of body) {
    length += chunk.byteLength;
    if (length > maxImageBytes) throw new Error('Image exceeds the size limit');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks, length);
}

export async function fetchCatalogImage(url) {
  const response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(8_000) });
  const contentType = response.headers.get('content-type')?.split(';', 1)[0].trim().toLowerCase();
  if (!response.ok || !response.body || !supportedTypes.has(contentType)
      || Number(response.headers.get('content-length')) > maxImageBytes) {
    await response.body?.cancel();
    return { status: response.ok ? 502 : response.status };
  }
  return { status: 200, contentType, body: await readImageBody(response.body) };
}
