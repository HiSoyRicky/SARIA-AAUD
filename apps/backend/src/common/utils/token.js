// token.js

import jwt from 'jsonwebtoken';
import { prisma } from '../../config/prisma.js';
import { getReporterIncidentDescription } from '../../modules/incidents/incidentDescription.js';
import { logger } from '../logger.js';

const secretKey = process.env.JWT_SECRET;

function generarTokenIncidencia(id, email) {
  const payload = { id, email, type: 'incident' };
  return jwt.sign(payload, secretKey, { algorithm: 'HS256', expiresIn: '730h' }); // 30 días
}

async function getIncidentByToken(token) {
  try {
    const decoded = jwt.verify(token, secretKey, { algorithms: ['HS256'] });
    if (decoded.type !== 'incident') return null;

    const id = Number(decoded.id);
    if (!Number.isInteger(id) || id <= 0) return null;

    const incident = await prisma.bd_incidents.findUnique({
      where: { id },
      select: {
        id: true,
        ticket_number: true,
        reporter_name: true,
        email: true,
        description: true,
        other_category_detail: true,
        creation_date: true,
        solution: true,
        solution_date: true,
        id_status: true,
        id_technician: true,
        ubications: { select: { name: true } },
        departments: { select: { name: true } },
        categories: { select: { name: true } },
        status: { select: { name: true } },
        users_bd_incidents_id_technicianTousers: {
          select: {
            nombre_completo: true,
            email: true,
          },
        },
      },
    });

    if (!incident) return null;

    return {
      id: incident.id,
      ticket_number: incident.ticket_number,
      reporter_name: incident.reporter_name,
      reporter_email: incident.email,
      ubication_name: incident.ubications?.name || null,
      department_name: incident.departments?.name || null,
      category_name: incident.categories?.name || null,
      description: getReporterIncidentDescription(incident.description),
      other_category_detail: incident.other_category_detail,
      creation_date: incident.creation_date,
      solution: incident.solution,
      solution_date: incident.solution_date,
      id_status: incident.id_status,
      status: incident.status?.name || null,
      id_technician: incident.id_technician,
      technician_full_name:
        incident.users_bd_incidents_id_technicianTousers?.nombre_completo || null,
      technician_email: incident.users_bd_incidents_id_technicianTousers?.email || null,
    };
  } catch (err) {
    if (err?.name === 'JsonWebTokenError' || err?.name === 'TokenExpiredError') {
      logger.warn({ event: 'incident.public_token.invalid' }, 'Enlace público de incidencia inválido o vencido');
    } else {
      logger.error(
        { errorName: err?.name || 'Error', errorCode: err?.code || null, event: 'incident.public_token.lookup_failed' },
        'No se pudo consultar incidencia por enlace público'
      );
    }
    throw err;
  }
}

export { generarTokenIncidencia, getIncidentByToken };
