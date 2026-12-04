// mailer.js

import nodemailer from 'nodemailer';
import { logger } from '../logger.js';

const mailPort = Number.parseInt(process.env.MAIL_PORT, 10);

const transporter = nodemailer.createTransport({
  host: process.env.MAIL_HOST,
  port: mailPort,
  secure: mailPort === 465,
  requireTLS: mailPort !== 465,
  connectionTimeout: 5000,
  greetingTimeout: 5000,
  socketTimeout: 10000,
  auth: {
    user: process.env.MAIL_USER,
    pass: process.env.MAIL_PASS,
  },
});

const sendMail = async ({ to, subject, html }) => {
  try {
    await transporter.sendMail({
      from: `"Sistema de Incidencias AAUD" <${process.env.MAIL_USER}>`,
      to,
      subject,
      html,
    });
  } catch (err) {
    logger.error(
      { event: 'mail.send.failed', errorCode: err?.code || null },
      'No se pudo enviar el correo'
    );
  }
};

export default sendMail;
