import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { AsyncLocalStorage } from 'node:async_hooks';
import { DataSource, EntityManager, QueryFailedError, SelectQueryBuilder } from 'typeorm';
import { RequestStatus } from '../common/enums';
import {
  AssignmentEntity, CategoryEntity, FeedbackEntity, HistoryEventEntity, ServiceRequestEntity, UserEntity,
} from '../database/entities';
import {
  AssignmentRecord, CategoryPatch, CategoryRecord, FeedbackRecord, FixflowStore, HistoryEventView, NewCategory,
  NewFeedback, NewHistoryEvent, NewServiceRequest, NewUser, RequestChange, RequestFilter, RequestListItem,
  ServiceRequestRecord, StoreConflictError, StoreSnapshot, UserRecord,
} from './fixflow-store.interface';
import { Mutex } from './mutex';

/**
 * The FixflowStore bound to FIXFLOW_STORE: everything is kept in an SQL database through TypeORM.
 *
 * Transactions
 *  - runExclusive() opens ONE database transaction around a service's whole "read, check the rules,
 *    write" sequence. If anything throws, the database rolls everything back.
 *  - The transaction's EntityManager travels in AsyncLocalStorage, so every store method called
 *    inside runExclusive() joins it without services passing a transaction object around.
 *  - SQLite has one connection and one writer, so transactions (and reads made outside them) take
 *    turns through a mutex. A reader therefore never sees another action's uncommitted data.
 *  - applyRequestChange() also compares the version column in its UPDATE ... WHERE, so a stale
 *    write changes no rows and is refused, even if a second process used the same database file.
 */
@Injectable()
export class DatabaseFixflowStore implements FixflowStore {
  readonly driver: string;
  private readonly mutex = new Mutex();
  private readonly transaction = new AsyncLocalStorage<EntityManager>();

  constructor(@InjectDataSource() private readonly db: DataSource) {
    this.driver = `${db.options.type} (TypeORM)`;
  }

  runExclusive<T>(work: () => Promise<T>): Promise<T> {
    if (this.transaction.getStore()) return work(); // already inside a transaction: join it
    return this.mutex.run(() => this.db.transaction((manager) => this.transaction.run(manager, work)));
  }

  /** One write method = one transaction, unless a surrounding runExclusive() already opened it. */
  private write<T>(work: (manager: EntityManager) => Promise<T>): Promise<T> {
    return this.runExclusive(() => work(this.transaction.getStore()!));
  }

  private read<T>(work: (manager: EntityManager) => Promise<T>): Promise<T> {
    const manager = this.transaction.getStore();
    return manager ? work(manager) : this.mutex.run(() => work(this.db.manager));
  }

  /** Turns a UNIQUE violation reported by the database into the store's own conflict error. */
  private async unique<T>(message: string, work: () => Promise<T>): Promise<T> {
    try {
      return await work();
    } catch (err) {
      if (err instanceof QueryFailedError && /UNIQUE constraint failed/i.test(err.message)) throw new StoreConflictError(message);
      throw err;
    }
  }

  private now(): string {
    return new Date().toISOString();
  }

  private toUser({ supportedCategories, ...user }: UserEntity): UserRecord {
    return { ...user, supportedCategoryIds: (supportedCategories ?? []).map((c) => c.id).sort((a, b) => a - b) };
  }

  /* ------------------------------------------------------------- seeding */

  isEmpty(): Promise<boolean> {
    return this.read(async (m) => (await m.count(UserEntity)) === 0);
  }

  async reset(snapshot: StoreSnapshot): Promise<void> {
    await this.write(async (m) => {
      // children first, because of the foreign keys
      for (const table of ['feedback', 'assignments', 'request_history', 'service_requests', 'technician_categories', 'users', 'categories']) {
        await m.query(`DELETE FROM "${table}"`);
      }
      await m.query('DELETE FROM sqlite_sequence'); // restart the AUTOINCREMENT counters
      await m.insert(CategoryEntity, snapshot.categories);
      for (const { supportedCategoryIds, ...user } of snapshot.users) {
        await m.save(UserEntity, { ...user, supportedCategories: supportedCategoryIds.map((id) => ({ id })) });
      }
      await m.insert(ServiceRequestEntity, snapshot.requests);
      await m.insert(HistoryEventEntity, snapshot.history);
      await m.insert(AssignmentEntity, snapshot.assignments);
      await m.insert(FeedbackEntity, snapshot.feedback);
    });
  }

  /* --------------------------------------------------------------- users */

  findUserById(id: number): Promise<UserRecord | null> {
    return this.read(async (m) => {
      const user = await m.findOne(UserEntity, { where: { id }, relations: { supportedCategories: true } });
      return user && this.toUser(user);
    });
  }

  findUserByEmail(email: string): Promise<UserRecord | null> {
    return this.read(async (m) => {
      const user = await m.findOne(UserEntity, { where: { email: email.trim().toLowerCase() }, relations: { supportedCategories: true } });
      return user && this.toUser(user);
    });
  }

  listUsers(): Promise<UserRecord[]> {
    return this.read(async (m) =>
      (await m.find(UserEntity, { relations: { supportedCategories: true }, order: { id: 'ASC' } })).map((u) => this.toUser(u)),
    );
  }

  createUser({ supportedCategoryIds, ...input }: NewUser): Promise<UserRecord> {
    return this.unique(`Email ${input.email} is already registered.`, () =>
      this.write(async (m) => {
        const supportedCategories = supportedCategoryIds.map((id) => ({ id }) as CategoryEntity);
        return this.toUser(await m.save(m.create(UserEntity, { ...input, createdAt: this.now(), supportedCategories })));
      }),
    );
  }

  /* ---------------------------------------------------------- categories */

  findCategoryById(id: number): Promise<CategoryRecord | null> {
    return this.read((m) => m.findOneBy(CategoryEntity, { id }));
  }

  findCategoryByName(name: string): Promise<CategoryRecord | null> {
    return this.read((m) => m.findOneBy(CategoryEntity, { name: name.trim() })); // the column is NOCASE
  }

  listCategories(): Promise<CategoryRecord[]> {
    return this.read((m) => m.find(CategoryEntity, { order: { id: 'ASC' } }));
  }

  createCategory(input: NewCategory): Promise<CategoryRecord> {
    const at = this.now();
    return this.unique(`A category named "${input.name}" already exists.`, () =>
      this.write((m) => m.save(m.create(CategoryEntity, { ...input, createdAt: at, updatedAt: at }))),
    );
  }

  updateCategory(id: number, patch: CategoryPatch): Promise<CategoryRecord> {
    return this.unique(`A category named "${patch.name}" already exists.`, () =>
      this.write(async (m) => {
        const { affected } = await m.update(CategoryEntity, { id }, { ...patch, updatedAt: this.now() });
        if (!affected) throw new StoreConflictError(`Category ${id} does not exist.`);
        return m.findOneByOrFail(CategoryEntity, { id });
      }),
    );
  }

  /* ------------------------------------------------------------ requests */

  findRequestById(id: number): Promise<ServiceRequestRecord | null> {
    return this.read((m) => m.findOneBy(ServiceRequestEntity, { id }));
  }

  listRequests(): Promise<ServiceRequestRecord[]> {
    return this.read((m) => m.find(ServiceRequestEntity, { order: { id: 'ASC' } }));
  }

  /** Adds one WHERE condition for every filter that was given. Values are always bound parameters. */
  private filtered(m: EntityManager, filter: RequestFilter): SelectQueryBuilder<ServiceRequestEntity> {
    const qb = m.createQueryBuilder(ServiceRequestEntity, 'r');
    if (filter.requesterId !== undefined) qb.andWhere('r.requesterId = :requesterId', filter);
    if (filter.assignedTechnicianId !== undefined) qb.andWhere('r.assignedTechnicianId = :assignedTechnicianId', filter);
    if (filter.statuses) qb.andWhere('r.status IN (:...statuses)', { statuses: filter.statuses });
    if (filter.categoryId !== undefined) qb.andWhere('r.categoryId = :categoryId', filter);
    if (filter.priority) qb.andWhere('r.priority = :priority', filter);
    // INSTR instead of LIKE: "%" and "_" in the search text are ordinary characters
    if (filter.search) qb.andWhere('INSTR(LOWER(r.title), LOWER(:search)) > 0', filter);
    return qb;
  }

  countRequests(filter: RequestFilter): Promise<number> {
    return this.read((m) => this.filtered(m, filter).getCount());
  }

  searchRequests(filter: RequestFilter, page: number, limit: number): Promise<{ items: RequestListItem[]; total: number }> {
    return this.read(async (m) => {
      const [rows, total] = await this.filtered(m, filter)
        .innerJoin('r.category', 'c').addSelect(['c.id', 'c.name'])
        .innerJoin('r.requester', 'u').addSelect(['u.id', 'u.fullName'])
        .leftJoin('r.assignedTechnician', 't').addSelect(['t.id', 't.fullName'])
        .orderBy('r.createdAt', 'DESC').addOrderBy('r.id', 'DESC')
        .skip((page - 1) * limit).take(limit)
        .getManyAndCount();
      const items = rows.map(({ category, requester, assignedTechnician, ...request }) => ({
        ...request, categoryName: category.name, requesterName: requester.fullName, technicianName: assignedTechnician?.fullName ?? null,
      }));
      return { items, total };
    });
  }

  createRequest(input: NewServiceRequest, creationEvent: NewHistoryEvent): Promise<ServiceRequestRecord> {
    return this.write(async (m) => {
      const at = this.now();
      const { identifiers } = await m.insert(ServiceRequestEntity, { ...input, status: RequestStatus.OPEN, version: 1, createdAt: at, updatedAt: at });
      const id = identifiers[0].id as number;
      await m.insert(HistoryEventEntity, { ...creationEvent, requestId: id, at });
      return m.findOneByOrFail(ServiceRequestEntity, { id });
    });
  }

  applyRequestChange(change: RequestChange): Promise<ServiceRequestRecord> {
    return this.write(async (m) => {
      const at = this.now();
      const { requestId, expectedVersion } = change;
      const { affected } = await m.update(
        ServiceRequestEntity,
        { id: requestId, version: expectedVersion },
        { ...change.patch, version: expectedVersion + 1, updatedAt: at },
      );
      if (!affected) {
        throw new StoreConflictError(`Request ${requestId} was changed by another action. Reload it and try again.`);
      }
      if (change.clearActiveAssignment) {
        await m
          .createQueryBuilder().update(AssignmentEntity)
          .set({ clearedAt: at, clearedReason: change.clearActiveAssignment.reason })
          .where('requestId = :requestId AND clearedAt IS NULL', { requestId })
          .execute();
      }
      if (change.createAssignment) await m.insert(AssignmentEntity, { ...change.createAssignment, requestId, assignedAt: at });
      if (change.historyEvent) await m.insert(HistoryEventEntity, { ...change.historyEvent, requestId, at });
      return m.findOneByOrFail(ServiceRequestEntity, { id: requestId });
    });
  }

  /* ----------------------------------------------- history & assignments */

  listHistory(requestId: number): Promise<HistoryEventView[]> {
    return this.read(async (m) => {
      const events = await m.find(HistoryEventEntity, { where: { requestId }, relations: { actor: true }, order: { at: 'ASC', id: 'ASC' } });
      return events.map(({ actor, ...event }) => ({ ...event, actorName: actor.fullName }));
    });
  }

  listAssignments(requestId: number): Promise<AssignmentRecord[]> {
    return this.read((m) => m.find(AssignmentEntity, { where: { requestId }, order: { id: 'ASC' } }));
  }

  /* ------------------------------------------------------------ feedback */

  findFeedbackByRequestId(requestId: number): Promise<FeedbackRecord | null> {
    return this.read((m) => m.findOneBy(FeedbackEntity, { requestId }));
  }

  listFeedback(): Promise<FeedbackRecord[]> {
    return this.read((m) => m.find(FeedbackEntity, { order: { id: 'ASC' } }));
  }

  createFeedback(input: NewFeedback): Promise<FeedbackRecord> {
    return this.unique(`Request ${input.requestId} already has feedback.`, () =>
      this.write(async (m) => {
        const { identifiers } = await m.insert(FeedbackEntity, { ...input, createdAt: this.now() });
        return m.findOneByOrFail(FeedbackEntity, { id: identifiers[0].id as number });
      }),
    );
  }
}
