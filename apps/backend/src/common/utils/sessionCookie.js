import { env } from '../../config/env.js';

const COOKIE_NAME = env.NODE_ENV === 'production' ? '__Host-aaud-session' : 'aaud-session';

export function readSessionCookie(request) {
  const cookieHeader = request?.headers?.cookie;
  if (typeof cookieHeader !== 'string') return null;

  for (const part of cookieHeader.split(';')) {
    const separator = part.indexOf('=');
    if (separator < 0) continue;

    const name = part.slice(0, separator).trim();
    if (name !== COOKIE_NAME) continue;

    try {
      return decodeURIComponent(part.slice(separator + 1).trim()) || null;
    } catch {
      return null;
    }
  }

  return null;
}

function cookieAttributes(maxAgeSeconds) {
  const attributes = [
    `${COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAgeSeconds}`,
  ];

  if (env.NODE_ENV === 'production') attributes.push('Secure');
  return attributes;
}

export function setSessionCookie(response, token) {
  const attributes = cookieAttributes(60 * 60);
  attributes[0] = `${COOKIE_NAME}=${encodeURIComponent(token)}`;
  response.append('Set-Cookie', attributes.join('; '));
}

export function clearSessionCookie(response) {
  const attributes = cookieAttributes(0);
  attributes.push('Expires=Thu, 01 Jan 1970 00:00:00 GMT');
  response.append('Set-Cookie', attributes.join('; '));
}

export const sessionCookieName = COOKIE_NAME;
