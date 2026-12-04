// Server.js
// SARIA - AAUD - Sistema de Administración de Recursos, Incidencias y Activos
// Autor: Ricardo Vargas
// Fecha de inicio 07/07/2025
// Fecha de presentación 07/07/2026

import { createServer } from 'node:http';
import app from './app.js';
import { logger } from './common/logger.js';
import { env, validateEnvironment } from './config/env.js';
import { prisma } from './config/prisma.js';
import { initSocket } from './config/socket.js';
import { synchronizeIncidentTicketNumberSequence } from './modules/incidents/ticketSequence.js';
import { syncInventoryClassification } from './modules/inventory/classification-sync.service.js';

const server = createServer(app);

async function startServer() {
  try {
    validateEnvironment();
    await prisma.$connect();
    logger.info('Conexión a base de datos establecida');
    await synchronizeIncidentTicketNumberSequence(prisma);
    logger.info('Secuencia de tickets de incidencias sincronizada');
    const classificationSync = await prisma.$transaction(
      (tx) => syncInventoryClassification({ db: tx }),
      { timeout: 120000 }
    );
    logger.info(classificationSync, 'Clasificación patrimonial sincronizada');

    const io = initSocket(server);
    app.set('io', io);
    server.listen(env.PORT, env.HOST, () => {
      logger.info({ port: env.PORT }, 'Servidor escuchando');
    });
  } catch (error) {
    logger.error(error, 'Error iniciando servidor');
    process.exit(1);
  }
}

async function shutdown(signal) {
  try {
    logger.info(`Señal ${signal} recibida. Cerrando aplicación...`);

    // Forzar cierre si algo se queda colgado
    const forceExit = setTimeout(() => {
      logger.error('Forzando cierre de la aplicación...');
      process.exit(1);
    }, 5000);

    // Cerrar servidor HTTP
    server.close(async () => {
      logger.info('Servidor HTTP cerrado');

      try {
        await prisma.$disconnect();
        logger.info('Prisma desconectado');
      } catch (err) {
        logger.error(err, 'Error cerrando Prisma');
      }

      clearTimeout(forceExit);
      process.exit(0);
    });
  } catch (error) {
    logger.error(error, 'Error durante shutdown');
    process.exit(1);
  }
}

// Manejo de errores globales
process.on('unhandledRejection', (err) => {
  logger.error(err, 'Unhandled Promise Rejection');
  shutdown('unhandledRejection');
});

process.on('uncaughtException', (err) => {
  logger.error(err, 'Uncaught Exception');
  shutdown('uncaughtException');
});

// Señales del sistema
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

await startServer();
