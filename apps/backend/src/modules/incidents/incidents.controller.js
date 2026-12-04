// incidents.controller.js

import catchAsync from '../../common/utils/catchAsync.js';
import * as service from './incidents.service.js';

export const getAll = catchAsync(async (req, res) => {
  const data = await service.getAll(req.user, req.query);
  res.json(data);
});

export const getById = catchAsync(async (req, res) => {
  const data = await service.getById(req.params.id, req.user);
  res.json(data);
});

export const getPublicByToken = catchAsync(async (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  const { token } = req.params;

  try {
    const incident = await service.getPublicByToken(token);

    if (!incident) {
      return res.status(404).json({
        success: false,
        code: 'INVALID_TOKEN',
        message: 'Token inválido o expirado. Solicita un nuevo enlace.',
        data: null,
      });
    }

    return res.json({ success: true, data: incident });
  } catch (err) {
    if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
      return res.status(400).json({
        success: false,
        code: 'INVALID_TOKEN',
        message: 'El enlace de la incidencia no es válido o ha caducado.',
        data: null,
      });
    }

    return next(err);
  }
});

export const getTonerOptions = catchAsync(async (req, res) => {
  const data = await service.getTonerOptions(req.query);
  res.json(data);
});

export const create = catchAsync(async (req, res) => {
  const data = await service.create({
    payload: req.body,
    req,
    io: req.app.get('io'),
  });

  res.json(data);
});

export const update = catchAsync(async (req, res) => {
  const data = await service.update({
    idParam: req.params.id,
    payload: req.body,
    currentUser: req.user,
    io: req.app.get('io'),
  });

  res.json(data);
});

export const remove = catchAsync(async (req, res) => {
  const data = await service.remove({
    idParam: req.params.id,
    password: req.body.password,
    currentUser: req.user,
    io: req.app.get('io'),
  });

  res.json(data);
});
