// notificationRecipients.service.js

import AppError from '../../common/utils/AppError.js';
import * as repository from './notificationRecipients.repository.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const getAll = async () => repository.findAll();

export const getActiveEmails = async () => {
  const rows = await repository.findActiveEmails();
  return rows.map((row) => row.email);
};

function parseRecipientId(id) {
  const parsedId = Number(id);
  if (!Number.isInteger(parsedId) || parsedId <= 0) {
    throw new AppError('ID de destinatario inválido', 400);
  }
  return parsedId;
}

export const create = async ({ email }, currentUser) => {
  const normalizedEmail = String(email || '').trim().toLowerCase();

  if (normalizedEmail.length > 254 || !EMAIL_REGEX.test(normalizedEmail)) {
    throw new AppError('El correo proporcionado no es válido', 400);
  }

  const existing = await repository.findByEmail(normalizedEmail);
  if (existing) {
    throw new AppError('Ese correo ya está registrado', 409);
  }

  return repository.create({ email: normalizedEmail, createdBy: currentUser?.id });
};

export const remove = async (id) => repository.remove(parseRecipientId(id));

export const setActive = async (id, active) => {
  if (typeof active !== 'boolean') {
    throw new AppError('El estado activo debe ser verdadero o falso', 400);
  }

  return repository.setActive(parseRecipientId(id), active);
};
