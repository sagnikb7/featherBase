import express from 'express';
import helmet from 'helmet';
import timeout from 'connect-timeout';
import lgr from '#logger';
import config from '#config';
import { CONSTANTS } from '#constants/common.js';

const logger = lgr('basic mw');

const basicMiddleware = (app) => {
  logger.info('🔧 Registering core middlewares');

  const upgradeInsecureRequests = config.get('disableHttpsUpgrade') ? null : [];

  const corsOrigin = config.get('corsOrigin');

  app.use(timeout('30s'));
  if (corsOrigin) {
    app.use((_req, res, next) => {
      res.set('Access-Control-Allow-Origin', corsOrigin);
      next();
    });
  }
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'", "'wasm-unsafe-eval'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: [
            "'self'",
            'data:',
            CONSTANTS.cdn.HOST_URL,
          ],
          connectSrc: [
            "'self'",
            CONSTANTS.cdn.HOST_URL,
            'https://huggingface.co',
            'https://*.huggingface.co',
            'https://*.hf.co',
            'https://cdn.jsdelivr.net',
          ],
          mediaSrc: ["'self'", 'blob:'],
          workerSrc: ["'self'", 'blob:'],
          fontSrc: ["'self'", 'https:', 'data:'],
          objectSrc: ["'none'"],
          frameAncestors: ["'none'"],
          upgradeInsecureRequests,
        },
      },
      crossOriginEmbedderPolicy: false,
      crossOriginResourcePolicy: { policy: corsOrigin ? 'cross-origin' : 'same-origin' },
    }),
  );

  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));
};

export default basicMiddleware;
