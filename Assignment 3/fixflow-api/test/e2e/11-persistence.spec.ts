import { dbDir } from '../file-db-env'; // must stay first: the app reads DB_PATH when it is imported
import { INestApplication } from '@nestjs/common';
import { rmSync } from 'node:fs';
import { FIXFLOW_STORE, FixflowStore } from '../../src/storage/fixflow-store.interface';
import { api, auth, createRequest, createTestApp, login } from '../helpers';

/** Assignment 3: the data is in a database file, so it survives a restart of the API. */
describe('[A3] Persistence', () => {
  let app: INestApplication;
  beforeAll(async () => (app = await createTestApp()));
  afterAll(async () => {
    await app.close();
    rmSync(dbDir, { recursive: true, force: true });
  });

  it('keeps accounts, requests, assignments and history after the API restarts, and does not seed again', async () => {
    await api(app).post('/api/auth/register').send({ fullName: 'Hamza Ali', email: 'hamza@fixflow.test', password: 'Campus2026' }).expect(201);
    const usman = await login(app, 'usman');
    const id = await createRequest(app, usman, { title: 'Survives a restart' });
    await api(app).post(`/api/requests/${id}/assign`).set(auth(await login(app, 'dispatcher'))).send({ technicianId: 5 }).expect(200);

    await app.close();
    app = await createTestApp(); // a new process would do exactly this

    await api(app).post('/api/auth/login').send({ email: 'hamza@fixflow.test', password: 'Campus2026' }).expect(200);
    const res = await api(app).get(`/api/requests/${id}`).set(auth(await login(app, 'usman'))).expect(200);
    expect(res.body.data.request).toMatchObject({ title: 'Survives a restart', status: 'ASSIGNED', assignedTechnicianId: 5 });
    expect(res.body.data.history.map((h: { actorName: string; toStatus: string }) => [h.actorName, h.toStatus])).toEqual([
      ['Usman Tariq', 'OPEN'], ['Nadia Qureshi', 'ASSIGNED'],
    ]);
    expect(await app.get<FixflowStore>(FIXFLOW_STORE).listUsers()).toHaveLength(8); // 7 demo users + Hamza
  });
});
