import { randomUUID } from 'node:crypto';
import lgr from '#logger';

const logger = lgr('request-logger');

const URLS_TO_IGNORE = ['/_health', '/_healthz', '/_readyz', '/swagger.json', '/grafana.json'];

const loggingMiddleware = (req, res, next) => {
  const { path, method } = req;
  if (URLS_TO_IGNORE.includes(path)) return next();
  req.id = randomUUID();
  logger.info({
    REQ_ID: req.id, TYPE: 'req', METHOD: method, URL: path, IP: req.ip,
    message: `→ ${method} ${path}`,
  });

  res.on('finish', () => {
    const status = res.statusCode;
    const emoji = status >= 500 ? '💥' : status >= 400 ? '⚠️' : '✅';
    const resLog = { REQ_ID: req.id, TYPE: 'res', STATUS: status };
    logger.info({ ...resLog, message: `${emoji} ${status} ← ${method} ${path}` });
  });

  return next();
};

export default loggingMiddleware;
