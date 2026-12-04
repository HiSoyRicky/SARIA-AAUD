// notificationRecipients.routes.js

import express from 'express';
import requirePermission from '../../common/middleware/requirePermission.js';
import { validateZod, z, zRequiredInt } from '../../common/utils/zodValidation.js';
import * as controller from './notificationRecipients.controller.js';

const router = express.Router();

const recipientIdParams = z.object({
  id: zRequiredInt('ID de destinatario inválido', { min: 1 }),
}).strict();

const createBody = z.object({
  email: z.string().trim().email('El correo proporcionado no es válido').max(254),
}).strict();

const activeBody = z.object({
  active: z.boolean(),
}).strict();

const validateRecipientId = validateZod({ params: recipientIdParams });
const validateCreate = validateZod({ body: createBody });
const validateActive = validateZod({ params: recipientIdParams, body: activeBody });

router.get('/', requirePermission('notification_settings.read'), controller.getAll);
router.post('/', requirePermission('notification_settings.create'), validateCreate, controller.create);
router.patch('/:id', requirePermission('notification_settings.update'), validateActive, controller.setActive);
router.delete(
  '/:id',
  requirePermission('notification_settings.delete'),
  validateRecipientId,
  controller.remove
);

export default router;
