import { INestApplication } from '@nestjs/common';
import { getDataSourceToken } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { Priority, RequestStatus } from '../../src/common/enums';
import { FIXFLOW_STORE, FixflowStore } from '../../src/storage/fixflow-store.interface';
import { api, auth, createTestApp, login } from '../helpers';

/** Assignment 3: the data really lives in an SQL database, is protected by it. */
describe('[A3] Database integrity', () => {
  let app: INestApplication;
  let db: DataSource;
  let store: FixflowStore;
  beforeAll(async () => {
    app = await createTestApp();
    db = app.get<DataSource>(getDataSourceToken());
    store = app.get(FIXFLOW_STORE);
  });
  afterAll(() => app.close());

  it('creates the schema with migrations and reports the database in /health', async () => {
    const tables = (await db.query(`SELECT name FROM sqlite_master WHERE type = 'table'`)).map((t: { name: string }) => t.name);
    expect(tables).toEqual(expect.arrayContaining([
      'users', 'categories', 'technician_categories', 'service_requests', 'request_history', 'assignments', 'feedback', 'migrations',
    ]));
    expect(await db.showMigrations()).toBe(false); // nothing pending
    expect((await api(app).get('/api/health')).body.data.storage).toBe('sqlite (TypeORM)');
  });

  it('matches the entities: no schema change is missing from the migrations', async () => {
    expect((await db.driver.createSchemaBuilder().log()).upQueries).toHaveLength(0);
  });

  it('stores only bcrypt password hashes', async () => {
    const rows = await db.query('SELECT passwordHash FROM users');
    rows.forEach((r: { passwordHash: string }) => expect(r.passwordHash).toMatch(/^\$2[aby]\$/));
  });

  it('refuses invalid rows itself: foreign keys, CHECK and UNIQUE constraints', async () => {
    await expect(db.query('UPDATE service_requests SET categoryId = 999 WHERE id = 1')).rejects.toThrow(/FOREIGN KEY/);
    await expect(db.query(`UPDATE service_requests SET status = 'LOST' WHERE id = 1`)).rejects.toThrow(/CHECK/);
    await expect(db.query('UPDATE feedback SET rating = 9 WHERE id = 1')).rejects.toThrow(/CHECK/);
    await expect(db.query('DELETE FROM users WHERE id = 2')).rejects.toThrow(/FOREIGN KEY/);
    await expect(db.query(`UPDATE categories SET name = 'PLUMBING' WHERE id = 1`)).rejects.toThrow(/UNIQUE/);
    // request 2 already has an active assignment
    await expect(
      db.query(`INSERT INTO assignments (requestId, technicianId, assignedById, assignedAt) VALUES (2, 7, 1, '2026-12-01')`),
    ).rejects.toThrow(/UNIQUE/);
  });

  it('rolls back the whole transaction when a later step fails', async () => {
    const before = (await store.listRequests()).length;
    const input = { title: 'Never saved', description: 'x'.repeat(20), categoryId: 1, building: 'A', room: '1', priority: Priority.LOW, requesterId: 2 };
    await expect(
      store.runExclusive(async () => {
        await store.createRequest(input, { fromStatus: null, toStatus: RequestStatus.OPEN, actorId: 2, note: null });
        expect(await store.listRequests()).toHaveLength(before + 1); // visible inside its own transaction
        throw new Error('something failed afterwards');
      }),
    ).rejects.toThrow('something failed afterwards');
    expect(await store.listRequests()).toHaveLength(before);
  });

  it('rolls back the request change when its history event cannot be saved', async () => {
    const request = (await store.findRequestById(1))!;
    await expect(
      store.applyRequestChange({
        requestId: 1, expectedVersion: request.version, patch: { status: RequestStatus.CANCELLED },
        historyEvent: { fromStatus: RequestStatus.OPEN, toStatus: RequestStatus.CANCELLED, actorId: 999, note: null }, // no such user
      }),
    ).rejects.toThrow(/FOREIGN KEY/);
    expect(await store.findRequestById(1)).toEqual(request);
  });

  it('treats search text as data: wildcards and SQL have no special meaning', async () => {
    const token = await login(app, 'dispatcher');
    for (const q of ['%', '_', `' OR 1=1 --`]) {
      const res = await api(app).get('/api/requests').query({ q }).set(auth(token)).expect(200);
      expect(res.body.data.total).toBe(0);
    }
    const res = await api(app).get('/api/requests').query({ q: 'PROJECTOR' }).set(auth(token)).expect(200);
    expect(res.body.data.items[0]).toMatchObject({ categoryName: 'IT Support', requesterName: 'Ali Raza', technicianName: null });
  });
});
