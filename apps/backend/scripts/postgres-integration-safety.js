const ALLOWED_QUERY_PARAMETERS = new Set(['schema']);
const ALLOWED_LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1']);

function unsafeDatabaseUrl() {
  return new Error(
    'AAUD_TEST_DATABASE_URL debe ser una URL PostgreSQL local cuyo nombre de base sea exactamente aaud_test.'
  );
}

export function validateDisposableDatabaseUrl(value) {
  if (typeof value !== 'string' || !value || value !== value.trim()) {
    throw unsafeDatabaseUrl();
  }

  let parsed;
  try {
    parsed = new URL(value);
  } catch {
    throw unsafeDatabaseUrl();
  }

  const hostname = parsed.hostname.replace(/^\[|\]$/g, '').toLowerCase();
  let databaseName;
  try {
    databaseName = decodeURIComponent(parsed.pathname.slice(1));
  } catch {
    throw unsafeDatabaseUrl();
  }

  if (
    !['postgres:', 'postgresql:'].includes(parsed.protocol) ||
    !ALLOWED_LOCAL_HOSTS.has(hostname) ||
    databaseName !== 'aaud_test' ||
    parsed.hash
  ) {
    throw unsafeDatabaseUrl();
  }

  for (const key of parsed.searchParams.keys()) {
    if (!ALLOWED_QUERY_PARAMETERS.has(key) || parsed.searchParams.getAll(key).length !== 1) {
      throw unsafeDatabaseUrl();
    }
  }

  if (parsed.searchParams.has('schema') && parsed.searchParams.get('schema') !== 'public') {
    throw unsafeDatabaseUrl();
  }

  return value;
}
