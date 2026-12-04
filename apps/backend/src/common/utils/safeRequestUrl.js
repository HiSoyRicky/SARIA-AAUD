export function safeRequestUrl(request) {
  const pathname = String(request?.path || request?.url || '/').split('?')[0];
  return pathname.replace(/(\/incidents\/public\/)[^/]+/i, '$1[redacted]');
}
