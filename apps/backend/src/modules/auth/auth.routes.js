// auth.routes.js

import express from 'express';
import authMiddleware from '../../common/middleware/authMiddleware.js';
import { requireCsrf, requireSameOrigin } from '../../common/middleware/csrfProtection.js';
import * as controller from './auth.controller.js';

const router = express.Router();

router.use((_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});

router.post('/register', controller.register);
router.post('/login', requireSameOrigin, controller.login);
router.get('/session', authMiddleware, controller.getSession);
router.post('/logout', authMiddleware, requireCsrf, controller.logout);
router.post('/password', authMiddleware, requireCsrf, controller.changeOwnPassword);

export default router;
