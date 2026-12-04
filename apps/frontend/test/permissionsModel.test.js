import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildLimitedInventoryPreset,
  buildUserPermissionPayload,
  expandPermissionCodesForCatalog,
  filterPermissionUsers,
  getEffectivePermissionSet,
  getEffectivePermissionDisplaySet,
  getPermissionLabels,
  getUserOverrideValue,
  groupPermissions,
  isAdministratorRoleName,
  normalizeCode,
  setFromList,
  toSortedArray,
} from '../src/modules/admin/components/permissions/permissionsModel.js';

test('normaliza códigos y conserva comodines como códigos literales', () => {
  assert.equal(normalizeCode('  Inventory.Read '), 'inventory.read');
  assert.deepEqual(setFromList(['*.*', 'inventory.*', '*.read', '  ']), new Set(['*.*', 'inventory.*', '*.read']));
});

test('formatea etiquetas y conserva las excepciones descriptivas', () => {
  assert.deepEqual(getPermissionLabels('admin.panel', 'read'), {
    label: 'Ver',
    description: 'Permite acceder al Panel de Administración.',
  });
  assert.deepEqual(getPermissionLabels('incidents', 'assign'), {
    label: 'Asignar técnico',
    description: 'Permite asignar o reasignar incidencias a técnicos.',
  });
  assert.deepEqual(getPermissionLabels('inventory', 'export_data'), {
    label: 'Export Data',
    description: 'Controla esta acción dentro del módulo.',
  });
});

test('agrupa y ordena permisos y busca en módulo, etiqueta y descripción', () => {
  const catalog = [
    { code: 'inventory.read', module: 'inventory', action: 'read' },
    { code: 'inventory.update', module: 'inventory', action: 'update' },
    { code: 'incidents.assign', module: 'incidents', action: 'assign' },
    { code: 'admin.panel.read', module: 'admin.panel', action: 'read' },
  ];

  const groups = groupPermissions(catalog, '');
  assert.deepEqual(groups.map((group) => group.module), ['incidents', 'inventory', 'admin.panel']);
  assert.deepEqual(groups.find((group) => group.module === 'inventory').permissions.map(({ action }) => action), ['update', 'read']);

  const filtered = groupPermissions(catalog, 'reasignar incidencias');
  assert.deepEqual(filtered.map((group) => group.module), ['incidents']);
  assert.equal(filtered[0].permissions[0].code, 'incidents.assign');
});

test('aplica primero grants y luego denies al conjunto heredado', () => {
  const effective = getEffectivePermissionSet(
    new Set(['inventory.read', 'inventory.update']),
    new Set(['inventory.create', 'inventory.update']),
    new Set(['inventory.update'])
  );

  assert.deepEqual(effective, new Set(['inventory.read', 'inventory.create']));
});

test('no expande comodines en la representación local', () => {
  const effective = getEffectivePermissionSet(new Set(['*.*']), new Set(), new Set());
  assert.equal(effective.has('*.*'), true);
  assert.equal(effective.has('inventory.read'), false);
});

test('expande comodines global, de módulo y de acción solo sobre el catálogo', () => {
  const catalog = [
    { code: 'inventory.read', module: 'inventory', action: 'read' },
    { code: 'inventory.update', module: 'inventory', action: 'update' },
    { code: 'users.read', module: 'users', action: 'read' },
    { code: 'admin.panel.read', module: 'admin.panel', action: 'read' },
  ];

  assert.deepEqual(
    expandPermissionCodesForCatalog(new Set(['*.*']), catalog),
    new Set(catalog.map(({ code }) => code))
  );
  assert.deepEqual(
    expandPermissionCodesForCatalog(new Set(['inventory.*']), catalog),
    new Set(['inventory.read', 'inventory.update'])
  );
  assert.deepEqual(
    expandPermissionCodesForCatalog(new Set(['*.read']), catalog),
    new Set(['inventory.read', 'users.read', 'admin.panel.read'])
  );
});

test('aplica grants y luego denies a códigos raw antes de expandir', () => {
  const catalog = [
    { code: 'inventory.read', module: 'inventory', action: 'read' },
    { code: 'inventory.update', module: 'inventory', action: 'update' },
    { code: 'users.read', module: 'users', action: 'read' },
  ];

  assert.deepEqual(
    getEffectivePermissionDisplaySet(
      new Set(['inventory.read']),
      new Set(['inventory.update']),
      new Set(['inventory.read']),
      catalog
    ),
    new Set(['inventory.update'])
  );

  // El backend quita el código exacto; un deny no elimina un acceso heredado por wildcard.
  assert.deepEqual(
    getEffectivePermissionDisplaySet(new Set(['inventory.*']), new Set(), new Set(['inventory.read']), catalog),
    new Set(['inventory.read', 'inventory.update'])
  );
});

test('presenta deny sobre grant si un estado legado contiene ambos códigos', () => {
  assert.equal(getUserOverrideValue('inventory.read', new Set(['inventory.read']), new Set()), 'allow');
  assert.equal(getUserOverrideValue('inventory.read', new Set(), new Set(['inventory.read'])), 'deny');
  assert.equal(getUserOverrideValue('inventory.read', new Set(), new Set()), 'inherit');
  assert.equal(getUserOverrideValue('inventory.read', new Set(['inventory.read']), new Set(['inventory.read'])), 'deny');
});

test('reconoce el rol administrador sin diferencias de mayúsculas ni acento', () => {
  assert.equal(isAdministratorRoleName(' ADMINISTRADOR '), true);
  assert.equal(isAdministratorRoleName(' Admin '), true);
  assert.equal(isAdministratorRoleName('administradór'), true);
  assert.equal(isAdministratorRoleName('Administrador de permisos'), false);
});

test('filtra personas por nombre, usuario y correo, y ordena payloads estables', () => {
  const users = [
    { id: 1, nombre_completo: 'Ana Pérez', username: 'aperez', email: 'ana@example.test' },
    { id: 2, nombre_completo: 'Luis Díaz', username: 'ldiaz', email: 'luis@example.test' },
  ];

  assert.equal(filterPermissionUsers(users, ''), users);
  assert.deepEqual(filterPermissionUsers(users, 'perez').map(({ id }) => id), [1]);
  assert.deepEqual(filterPermissionUsers(users, 'LDIAZ').map(({ id }) => id), [2]);
  assert.deepEqual(filterPermissionUsers(users, 'example.test').map(({ id }) => id), [1, 2]);
  assert.deepEqual(toSortedArray(new Set(['inventory.update', 'inventory.read'])), [
    'inventory.read',
    'inventory.update',
  ]);
});

test('el preset de inventario conserva excepciones ajenas y guarda grants/denies ordenados', () => {
  const payload = buildLimitedInventoryPreset(
    new Set(['users.read', 'inventory.update']),
    new Set(['inventory.update_location', 'models.delete'])
  );

  assert.deepEqual(payload, {
    grants: [
      'inventory.update_assignee',
      'inventory.update_department',
      'inventory.update_location',
      'users.read',
    ],
    denies: ['inventory.update', 'models.delete'],
  });
  assert.deepEqual(
    buildUserPermissionPayload(new Set(['z.read', 'a.read']), new Set(['b.delete'])),
    { grants: ['a.read', 'z.read'], denies: ['b.delete'] }
  );
  assert.deepEqual(
    buildUserPermissionPayload(new Set(['*.*', 'inventory.*']), new Set(['users.delete'])),
    { grants: ['*.*', 'inventory.*'], denies: ['users.delete'] }
  );
});
