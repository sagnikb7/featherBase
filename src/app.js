import express from 'express';
import path from 'path';

import config from '#config';
import requestLogger from '#middlewares/requestLogger.js';
import registerLocalPipelineDoc from '#middlewares/localPipelineDoc.js';
import applicationRouter from '#routes/index.js';
import basicMW from '#middlewares/basic.js';
import errorHandlerMW from '#middlewares/errorHandler.js';

const ROOT = process.cwd();

const app = express();
basicMW(app);

app.use(requestLogger);

app.get('/_health', (req, res) => { res.status(200).json({ status: 'ok' }); });

const mode = config.get('mode');
if (mode === 'server') {
  registerLocalPipelineDoc(app, ROOT);
  applicationRouter(app);

  if (!process.env.NETLIFY) {
    // Static files: built frontend + public assets
    app.use(express.static(path.join(ROOT, 'web/dist'), {
      setHeaders: (res, filePath) => {
        const isUnstableEntry = filePath.endsWith(`${path.sep}sw.js`)
          || filePath.endsWith(`${path.sep}manifest.json`)
          || filePath.endsWith(`${path.sep}index.html`);
        if (isUnstableEntry) {
          res.setHeader('Cache-Control', 'no-cache');
        } else if (filePath.includes(`${path.sep}assets${path.sep}`)) {
          res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        }
      },
    }));
    app.use(express.static(path.join(ROOT, 'public')));

    // SPA fallback — serve index.html for unmatched frontend GET/HEAD routes
    app.use('/', (req, res, next) => {
      if ((req.method !== 'GET' && req.method !== 'HEAD') || /^\/(?:v1\.0|data)\//.test(req.path)) {
        next();
        return;
      }
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(path.join(ROOT, 'web/dist/index.html'));
    });
  }
} else {
  throw new Error('server type not supported');
}
errorHandlerMW(app);

export default app;
