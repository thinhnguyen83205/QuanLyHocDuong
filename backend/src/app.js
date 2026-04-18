const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const apiBundle = require('./routes/api.bundle');
const { requestContext } = require('./middleware/requestContext');
const { requestLogger } = require('./middleware/requestLogger');
const { notFound } = require('./middleware/notFound');
const { errorHandler } = require('./middleware/errorHandler');

function createApp() {
  const app = express();

  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(cors());
  app.use(requestContext);
  app.use(express.json());
  app.use(requestLogger);

  app.use(
    '/uploads',
    express.static(path.join(__dirname, '..', 'uploads'), {
      fallthrough: false,
      maxAge: '1d',
    }),
  );

  /** REST chuẩn: /api/v1 — alias /api giữ tương thích cũ */
  app.use('/api/v1', apiBundle);
  app.use('/api', apiBundle);

  app.get('/health', (req, res) => {
    res.json({ ok: true });
  });

  app.use(notFound);
  app.use(errorHandler);

  return app;
}

module.exports = { createApp };
