// app.js

import compression from 'compression';
import cors from 'cors';
import express from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import crypto from 'node:crypto';
import pinoHttp from 'pino-http';

import { logger, serializeResponseForLog } from './common/logger.js';
import errorHandler from './common/middleware/errorHandler.js';
import { csrfCookieGuard } from './common/middleware/csrfProtection.js';
import { env } from './config/env.js';
import routes from './modules/routes.js';
import { safeRequestUrl } from './common/utils/safeRequestUrl.js';

const app = express();
app.set('trust proxy', env.TRUST_PROXY_HOPS);

if (env.NODE_ENV === 'production') {
  app.use((req, res, next) => {
    if (req.secure || req.path === '/health') return next();
    return res.redirect(308, `${new URL(env.API_PUBLIC_URL).origin}${req.originalUrl}`);
  });
}

app.use(
  pinoHttp({
    logger,

    genReqId: () => crypto.randomUUID(),

    redact: ['req.url', 'req.headers.authorization', 'req.headers.cookie'],

    serializers: {
      req: (request) => ({
        id: request.id,
        method: request.method,
        url: safeRequestUrl(request),
        remoteAddress: request.remoteAddress,
      }),
      res: serializeResponseForLog,
    },

    customLogLevel: function (req, res) {
      if (res.statusCode >= 500) return 'error';
      if (res.statusCode >= 400) return 'warn';

      return 'info';
    },

    customSuccessMessage: function (req) {
      return `${req.method} ${safeRequestUrl(req)} completed`;
    },

    customErrorMessage: function (req) {
      return `${req.method} ${safeRequestUrl(req)} failed`;
    },
  })
);

app.use(
  helmet({
    contentSecurityPolicy: true,
    crossOriginEmbedderPolicy: true,
    hsts: true,
  })
);

export const loginLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  validate: { trustProxy: false },
  handler: (req, res) => {
    const retryAfter = Math.ceil((req.rateLimit.resetTime.getTime() - Date.now()) / 1000);

    res.set('Retry-After', String(retryAfter));

    res.status(429).json({
      error: 'Demasiados intentos de inicio de sesión.',
      retryAfter,
    });
  },
});

export const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 1200,
  standardHeaders: true,
  legacyHeaders: false,
  validate: { trustProxy: false },
  handler: (req, res) => {
    const retryAfter = Math.max(
      1,
      Math.ceil((req.rateLimit.resetTime.getTime() - Date.now()) / 1000)
    );
    req.log?.warn({ event: 'rate_limit.exceeded', ip: req.ip, path: req.path }, 'Límite de solicitudes excedido');
    res.set('Retry-After', String(retryAfter));
    res.status(429).json({ error: 'Demasiadas solicitudes. Intenta nuevamente más tarde.', retryAfter });
  },
});

app.use('/api', apiLimiter);
app.use('/api/auth/login', loginLimiter);

app.use(
  cors({
    origin: new URL(env.FRONTEND_URL).origin,
    credentials: true,
    methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'X-CSRF-Token'],
    exposedHeaders: ['Retry-After'],
    maxAge: 600,
  })
);

app.use(compression());

app.use(csrfCookieGuard);
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb', parameterLimit: 100 }));

app.get('/health', (req, res) => {
  res.status(200).json({ status: 'ok' });
});

app.use('/api', routes);

app.use((req, res, next) => {
  const err = new Error('Route not found');
  err.statusCode = 404;
  next(err);
});

app.use(errorHandler);

export default app;
