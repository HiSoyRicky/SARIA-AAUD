import assert from 'node:assert/strict';

export async function runIncidentWorkflow({
  request,
  directDb,
  tokenFor,
  loggedIn,
  user,
  scopedIncidentReader,
  technician,
  fixture,
  suffix,
  location,
  department,
  status,
  assignedStatus,
  resolvedStatus,
}) {
  const category = await directDb.categories.create({
    data: { name: `PGIT Incident ${suffix}` },
  });
  fixture.categoryIds.push(category.id);
  const reporterName = `PG Reporter ${suffix}`;
  const created = await request({
    path: '/api/incidents',
    method: 'POST',
    cookie: loggedIn.cookie,
    csrfToken: loggedIn.body.csrfToken,
    body: {
      reporter_name: reporterName,
      email: null,
      id_ubication: location.id,
      id_department: department.id,
      id_category: category.id,
      description: `Incidencia API sintética ${suffix}`,
    },
  });
  assert.equal(created.status, 200);
  const incidentId = Number(created.body.id_incident);
  assert.ok(Number.isInteger(incidentId) && incidentId > 0);
  fixture.incidentIds.push(incidentId);

  const storedCreated = await directDb.bd_incidents.findUnique({ where: { id: incidentId } });
  assert.equal(storedCreated?.reporter_name, reporterName);
  assert.equal(storedCreated?.id_status, status.id);
  assert.equal(storedCreated?.id_department, department.id);

  const assigned = await request({
    path: `/api/incidents/${incidentId}`,
    method: 'PUT',
    cookie: loggedIn.cookie,
    csrfToken: loggedIn.body.csrfToken,
    body: { id_technician: technician.id, silent: true },
  });
  assert.equal(assigned.status, 200);
  assert.equal(assigned.body.id_status, assignedStatus.id);
  assert.equal(assigned.body.id_technician, technician.id);
  assert.equal(assigned.body.assigned_by, user.id);

  const listed = await request({
    path: `/api/incidents?page=1&limit=20&search=${encodeURIComponent(reporterName)}`,
    cookie: loggedIn.cookie,
  });
  assert.equal(listed.status, 200);
  assert.equal(listed.body.total, 1);
  assert.equal(listed.body.data[0].id_incident, incidentId);

  const scopedSession = tokenFor(scopedIncidentReader.id);
  const outOfScopePage = await request({
    path: '/api/incidents?page=1&limit=20',
    cookie: scopedSession.cookie,
  });
  assert.equal(outOfScopePage.status, 200);
  assert.equal(outOfScopePage.body.total, 0);
  const outOfScopeDetail = await request({
    path: `/api/incidents/${incidentId}`,
    cookie: scopedSession.cookie,
  });
  assert.equal(outOfScopeDetail.status, 404);

  const resolved = await request({
    path: `/api/incidents/${incidentId}`,
    method: 'PUT',
    cookie: loggedIn.cookie,
    csrfToken: loggedIn.body.csrfToken,
    body: {
      status: 'Resuelto',
      solution: 'Resolución sintética verificada.',
      solution_date: new Date().toISOString(),
      silent: true,
    },
  });
  assert.equal(resolved.status, 200);
  assert.equal(resolved.body.id_status, resolvedStatus.id);
  assert.equal(resolved.body.solution, 'Resolución sintética verificada.');

  const storedResolved = await directDb.bd_incidents.findUnique({ where: { id: incidentId } });
  assert.equal(storedResolved?.id_status, resolvedStatus.id);
  assert.equal(storedResolved?.id_technician, technician.id);
  assert.equal(storedResolved?.solution, 'Resolución sintética verificada.');

  const immutableResolved = await request({
    path: `/api/incidents/${incidentId}`,
    method: 'PUT',
    cookie: loggedIn.cookie,
    csrfToken: loggedIn.body.csrfToken,
    body: { description: 'No debe permitirse editar luego de resolver.', silent: true },
  });
  assert.equal(immutableResolved.status, 400);
}
