import {
  Check, Column, Entity, Index, JoinColumn, JoinTable, ManyToMany, ManyToOne, OneToMany, PrimaryGeneratedColumn,
} from 'typeorm';
import { Priority, RequestStatus, Role } from '../common/enums';

/**
 * The FixFlow tables. Dates are ISO-8601 UTC text (SQLite has no date type; ISO text sorts correctly).
 * Besides the checks in the services, the database protects the data itself: foreign keys, unique
 * indexes and CHECK constraints refuse invalid rows even if a bug got past the code.
 */

const inList = (column: string, values: object) => `"${column}" IN (${Object.values(values).map((v) => `'${v}'`).join(', ')})`;

@Entity('users')
@Check('chk_users_role', inList('role', Role))
export class UserEntity {
  @PrimaryGeneratedColumn() id: number;
  @Column({ type: 'varchar', length: 80 }) fullName: string;
  @Column({ type: 'varchar', length: 254, unique: true }) email: string; // trimmed + lower-case
  @Column({ type: 'varchar', length: 100 }) passwordHash: string; // bcrypt hash only
  @Column({ type: 'varchar', length: 20 }) role: Role;
  @Column({ type: 'varchar', length: 30 }) createdAt: string;

  /** Categories a technician can work on (many-to-many through technician_categories). */
  @ManyToMany(() => CategoryEntity)
  @JoinTable({ name: 'technician_categories', joinColumn: { name: 'technicianId' }, inverseJoinColumn: { name: 'categoryId' } })
  supportedCategories: CategoryEntity[];
}

@Entity('categories')
export class CategoryEntity {
  @PrimaryGeneratedColumn() id: number;
  @Column({ type: 'varchar', length: 50, unique: true, collation: 'NOCASE' }) name: string; // unique, ignoring case
  @Column({ type: 'varchar', length: 300 }) description: string;
  @Column({ type: 'boolean', default: true }) active: boolean;
  @Column({ type: 'varchar', length: 30 }) createdAt: string;
  @Column({ type: 'varchar', length: 30 }) updatedAt: string;
}

@Entity('service_requests')
@Check('chk_requests_status', inList('status', RequestStatus))
@Check('chk_requests_priority', inList('priority', Priority))
@Index('idx_requests_requester_status', ['requesterId', 'status'])
@Index('idx_requests_technician_status', ['assignedTechnicianId', 'status'])
@Index('idx_requests_created', ['createdAt'])
export class ServiceRequestEntity {
  @PrimaryGeneratedColumn() id: number;
  @Column({ type: 'varchar', length: 100 }) title: string;
  @Column({ type: 'varchar', length: 1000 }) description: string;
  @Column({ type: 'varchar', length: 80 }) building: string;
  @Column({ type: 'varchar', length: 30 }) room: string;
  @Column({ type: 'varchar', length: 10 }) priority: Priority;
  @Column({ type: 'varchar', length: 20 }) status: RequestStatus;
  @Column({ type: 'varchar', length: 1000, nullable: true }) resolutionNote: string | null;
  @Column({ type: 'integer', default: 1 }) version: number; // optimistic lock, see applyRequestChange
  @Column({ type: 'varchar', length: 30 }) createdAt: string;
  @Column({ type: 'varchar', length: 30 }) updatedAt: string;

  @Column({ type: 'integer' }) categoryId: number;
  @ManyToOne(() => CategoryEntity, { onDelete: 'RESTRICT' }) @JoinColumn({ name: 'categoryId' }) category: CategoryEntity;

  @Column({ type: 'integer' }) requesterId: number;
  @ManyToOne(() => UserEntity, { onDelete: 'RESTRICT' }) @JoinColumn({ name: 'requesterId' }) requester: UserEntity;

  @Column({ type: 'integer', nullable: true }) assignedTechnicianId: number | null;
  @ManyToOne(() => UserEntity, { onDelete: 'RESTRICT' }) @JoinColumn({ name: 'assignedTechnicianId' }) assignedTechnician: UserEntity | null;

  @Column({ type: 'integer', nullable: true }) resolvedByTechnicianId: number | null;
  @ManyToOne(() => UserEntity, { onDelete: 'RESTRICT' }) @JoinColumn({ name: 'resolvedByTechnicianId' }) resolvedByTechnician: UserEntity | null;

  @OneToMany(() => HistoryEventEntity, (h) => h.request) history: HistoryEventEntity[];
}

@Entity('request_history')
@Index('idx_history_request', ['requestId'])
export class HistoryEventEntity {
  @PrimaryGeneratedColumn() id: number;
  @Column({ type: 'integer' }) requestId: number;
  @ManyToOne(() => ServiceRequestEntity, (r) => r.history, { onDelete: 'CASCADE' }) @JoinColumn({ name: 'requestId' }) request: ServiceRequestEntity;
  @Column({ type: 'varchar', length: 20, nullable: true }) fromStatus: RequestStatus | null; // null = creation
  @Column({ type: 'varchar', length: 20 }) toStatus: RequestStatus;
  @Column({ type: 'integer' }) actorId: number;
  @ManyToOne(() => UserEntity, { onDelete: 'RESTRICT' }) @JoinColumn({ name: 'actorId' }) actor: UserEntity;
  @Column({ type: 'varchar', length: 1000, nullable: true }) note: string | null;
  @Column({ type: 'varchar', length: 30 }) at: string;
}

@Entity('assignments')
// a request can have many past assignments but only ONE that is still active
@Index('uq_active_assignment', ['requestId'], { unique: true, where: '"clearedAt" IS NULL' })
export class AssignmentEntity {
  @PrimaryGeneratedColumn() id: number;
  @Column({ type: 'integer' }) requestId: number;
  @ManyToOne(() => ServiceRequestEntity, { onDelete: 'CASCADE' }) @JoinColumn({ name: 'requestId' }) request: ServiceRequestEntity;
  @Column({ type: 'integer' }) technicianId: number;
  @ManyToOne(() => UserEntity, { onDelete: 'RESTRICT' }) @JoinColumn({ name: 'technicianId' }) technician: UserEntity;
  @Column({ type: 'integer' }) assignedById: number;
  @ManyToOne(() => UserEntity, { onDelete: 'RESTRICT' }) @JoinColumn({ name: 'assignedById' }) assignedBy: UserEntity;
  @Column({ type: 'varchar', length: 30 }) assignedAt: string;
  @Column({ type: 'varchar', length: 30, nullable: true }) clearedAt: string | null;
  @Column({ type: 'varchar', length: 500, nullable: true }) clearedReason: string | null;
}

@Entity('feedback')
@Check('chk_feedback_rating', '"rating" BETWEEN 1 AND 5')
export class FeedbackEntity {
  @PrimaryGeneratedColumn() id: number;
  @Column({ type: 'integer', unique: true }) requestId: number; // one feedback per request
  @ManyToOne(() => ServiceRequestEntity, { onDelete: 'CASCADE' }) @JoinColumn({ name: 'requestId' }) request: ServiceRequestEntity;
  @Column({ type: 'integer' }) requesterId: number;
  @ManyToOne(() => UserEntity, { onDelete: 'RESTRICT' }) @JoinColumn({ name: 'requesterId' }) requester: UserEntity;
  @Column({ type: 'integer' }) technicianId: number;
  @ManyToOne(() => UserEntity, { onDelete: 'RESTRICT' }) @JoinColumn({ name: 'technicianId' }) technician: UserEntity;
  @Column({ type: 'integer' }) rating: number;
  @Column({ type: 'varchar', length: 500, nullable: true }) comment: string | null;
  @Column({ type: 'varchar', length: 30 }) createdAt: string;
}

export const ENTITIES = [UserEntity, CategoryEntity, ServiceRequestEntity, HistoryEventEntity, AssignmentEntity, FeedbackEntity];
