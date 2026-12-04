// logger.js

import pino from 'pino';

const loggerOptions = {
  level: 'info',
  base: {
    service: 'aaud-backend',
  },
  timestamp: pino.stdTimeFunctions.isoTime,
};

if (process.env.NODE_ENV !== 'production') {
  loggerOptions.transport = {
    target: 'pino-pretty',
    options: {
      colorize: true,
      translateTime: 'SYS:standard',
      ignore: 'pid,hostname',
    },
  };
}

export const logger = pino(loggerOptions);

export function serializeResponseForLog(response) {
  return { statusCode: response.statusCode };
}
