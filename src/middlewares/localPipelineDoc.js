import path from 'path';
import { readFile } from 'fs/promises';
import config from '#config';

const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);
const LOOPBACK_IPS = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);

const LOCAL_DOC_CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "script-src-attr 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com data:",
  "img-src 'self' data: https://featherbase.netlify.app",
  "object-src 'none'",
  "frame-ancestors 'none'",
].join('; ');

function extractHostName(rawHost = '') {
  const trimmed = String(rawHost).trim().toLowerCase();
  if (!trimmed) return '';
  if (trimmed.startsWith('[')) {
    const end = trimmed.indexOf(']');
    return end !== -1 ? trimmed.slice(0, end + 1) : trimmed;
  }
  return trimmed.split(':')[0];
}

function hasProxyHeaders(headers = {}) {
  return Boolean(
    headers['x-forwarded-for']
    || headers['x-forwarded-host']
    || headers['x-real-ip']
    || headers.forwarded,
  );
}

export function isLocalPipelineRequest(
  req,
  {
    env = config.get('env'),
    isNetlify = Boolean(process.env.NETLIFY),
    allowDockerLoopback = config.get('enablePipelineDoc'),
  } = {},
) {
  if (isNetlify) return false;
  if (hasProxyHeaders(req.headers)) return false;

  const host = extractHostName(req.headers?.host || req.hostname || '');
  if (!LOOPBACK_HOSTS.has(host)) return false;

  if (allowDockerLoopback) return true;
  if (env === 'production') return false;

  const remoteAddress = req.socket?.remoteAddress || req.ip || '';
  return LOOPBACK_IPS.has(remoteAddress);
}

export default function registerLocalPipelineDoc(app, rootDir = process.cwd()) {
  const htmlPath = path.join(rootDir, 'docs/pipeline-explainer.html');

  app.get(['/pipeline', '/pipeline-explainer.html'], async (req, res, next) => {
    if (!isLocalPipelineRequest(req)) {
      res.status(404).json({ status: false, message: 'Not found' });
      return;
    }

    try {
      const html = await readFile(htmlPath, 'utf8');
      res.setHeader('Content-Security-Policy', LOCAL_DOC_CSP);
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('X-Robots-Tag', 'noindex, nofollow');
      res.type('html').status(200).send(html);
    } catch (err) {
      next(err);
    }
  });
}
