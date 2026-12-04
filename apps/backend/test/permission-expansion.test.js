import test from 'node:test';
import assert from 'node:assert/strict';
import { expandPermissionCodes } from '../src/common/rbac/permissions.service.js';
import { PERMISSION_CODES } from '../src/common/rbac/permissions.catalog.js';

test('expandPermissionCodes preserves exact grants and expands wildcards in catalog order', () => {
  const expanded = expandPermissionCodes(['inventory.read', 'users.*']);

  assert.deepEqual(
    expanded,
    PERMISSION_CODES.filter(
      (code) => code === 'inventory.read' || code.startsWith('users.')
    )
  );
});

test('expandPermissionCodes expands the global wildcard to the complete catalog', () => {
  assert.deepEqual(expandPermissionCodes(['*.*']), PERMISSION_CODES);
});

test('expandPermissionCodes ignores unknown grants and returns an empty list by default', () => {
  assert.deepEqual(expandPermissionCodes(['unknown.permission']), []);
  assert.deepEqual(expandPermissionCodes(), []);
});
