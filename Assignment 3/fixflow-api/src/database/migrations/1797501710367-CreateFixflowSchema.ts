import { MigrationInterface, QueryRunner } from "typeorm";

export class CreateFixflowSchema1797501710367 implements MigrationInterface {
    name = 'CreateFixflowSchema1797501710367'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "users" ("id" integer PRIMARY KEY AUTOINCREMENT NOT NULL, "fullName" varchar(80) NOT NULL, "email" varchar(254) NOT NULL, "passwordHash" varchar(100) NOT NULL, "role" varchar(20) NOT NULL, "createdAt" varchar(30) NOT NULL, CONSTRAINT "UQ_97672ac88f789774dd47f7c8be3" UNIQUE ("email"), CONSTRAINT "chk_users_role" CHECK ("role" IN ('REQUESTER', 'TECHNICIAN', 'DISPATCHER')))`);
        await queryRunner.query(`CREATE TABLE "categories" ("id" integer PRIMARY KEY AUTOINCREMENT NOT NULL, "name" varchar(50) COLLATE NOCASE NOT NULL, "description" varchar(300) NOT NULL, "active" boolean NOT NULL DEFAULT (1), "createdAt" varchar(30) NOT NULL, "updatedAt" varchar(30) NOT NULL, CONSTRAINT "UQ_8b0be371d28245da6e4f4b61878" UNIQUE ("name"))`);
        await queryRunner.query(`CREATE TABLE "service_requests" ("id" integer PRIMARY KEY AUTOINCREMENT NOT NULL, "title" varchar(100) NOT NULL, "description" varchar(1000) NOT NULL, "building" varchar(80) NOT NULL, "room" varchar(30) NOT NULL, "priority" varchar(10) NOT NULL, "status" varchar(20) NOT NULL, "resolutionNote" varchar(1000), "version" integer NOT NULL DEFAULT (1), "createdAt" varchar(30) NOT NULL, "updatedAt" varchar(30) NOT NULL, "categoryId" integer NOT NULL, "requesterId" integer NOT NULL, "assignedTechnicianId" integer, "resolvedByTechnicianId" integer, CONSTRAINT "chk_requests_priority" CHECK ("priority" IN ('LOW', 'MEDIUM', 'HIGH')), CONSTRAINT "chk_requests_status" CHECK ("status" IN ('OPEN', 'ASSIGNED', 'IN_PROGRESS', 'RESOLVED', 'CLOSED', 'CANCELLED')))`);
        await queryRunner.query(`CREATE INDEX "idx_requests_created" ON "service_requests" ("createdAt") `);
        await queryRunner.query(`CREATE INDEX "idx_requests_technician_status" ON "service_requests" ("assignedTechnicianId", "status") `);
        await queryRunner.query(`CREATE INDEX "idx_requests_requester_status" ON "service_requests" ("requesterId", "status") `);
        await queryRunner.query(`CREATE TABLE "request_history" ("id" integer PRIMARY KEY AUTOINCREMENT NOT NULL, "requestId" integer NOT NULL, "fromStatus" varchar(20), "toStatus" varchar(20) NOT NULL, "actorId" integer NOT NULL, "note" varchar(1000), "at" varchar(30) NOT NULL)`);
        await queryRunner.query(`CREATE INDEX "idx_history_request" ON "request_history" ("requestId") `);
        await queryRunner.query(`CREATE TABLE "assignments" ("id" integer PRIMARY KEY AUTOINCREMENT NOT NULL, "requestId" integer NOT NULL, "technicianId" integer NOT NULL, "assignedById" integer NOT NULL, "assignedAt" varchar(30) NOT NULL, "clearedAt" varchar(30), "clearedReason" varchar(500))`);
        await queryRunner.query(`CREATE UNIQUE INDEX "uq_active_assignment" ON "assignments" ("requestId") WHERE "clearedAt" IS NULL`);
        await queryRunner.query(`CREATE TABLE "feedback" ("id" integer PRIMARY KEY AUTOINCREMENT NOT NULL, "requestId" integer NOT NULL, "requesterId" integer NOT NULL, "technicianId" integer NOT NULL, "rating" integer NOT NULL, "comment" varchar(500), "createdAt" varchar(30) NOT NULL, CONSTRAINT "UQ_1a57162dc63be81ea414a50b2cd" UNIQUE ("requestId"), CONSTRAINT "chk_feedback_rating" CHECK ("rating" BETWEEN 1 AND 5))`);
        await queryRunner.query(`CREATE TABLE "technician_categories" ("technicianId" integer NOT NULL, "categoryId" integer NOT NULL, PRIMARY KEY ("technicianId", "categoryId"))`);
        await queryRunner.query(`CREATE INDEX "IDX_bb09d8cdd9aaf44f82db3caa1a" ON "technician_categories" ("technicianId") `);
        await queryRunner.query(`CREATE INDEX "IDX_688d985f1d92bb70a5e4ad46e2" ON "technician_categories" ("categoryId") `);
        await queryRunner.query(`DROP INDEX "idx_requests_created"`);
        await queryRunner.query(`DROP INDEX "idx_requests_technician_status"`);
        await queryRunner.query(`DROP INDEX "idx_requests_requester_status"`);
        await queryRunner.query(`CREATE TABLE "temporary_service_requests" ("id" integer PRIMARY KEY AUTOINCREMENT NOT NULL, "title" varchar(100) NOT NULL, "description" varchar(1000) NOT NULL, "building" varchar(80) NOT NULL, "room" varchar(30) NOT NULL, "priority" varchar(10) NOT NULL, "status" varchar(20) NOT NULL, "resolutionNote" varchar(1000), "version" integer NOT NULL DEFAULT (1), "createdAt" varchar(30) NOT NULL, "updatedAt" varchar(30) NOT NULL, "categoryId" integer NOT NULL, "requesterId" integer NOT NULL, "assignedTechnicianId" integer, "resolvedByTechnicianId" integer, CONSTRAINT "chk_requests_priority" CHECK ("priority" IN ('LOW', 'MEDIUM', 'HIGH')), CONSTRAINT "chk_requests_status" CHECK ("status" IN ('OPEN', 'ASSIGNED', 'IN_PROGRESS', 'RESOLVED', 'CLOSED', 'CANCELLED')), CONSTRAINT "FK_9ea2dfed97e371c7fe323ccfe3c" FOREIGN KEY ("categoryId") REFERENCES "categories" ("id") ON DELETE RESTRICT ON UPDATE NO ACTION, CONSTRAINT "FK_2e2827d970e3b50b322cee2ab3f" FOREIGN KEY ("requesterId") REFERENCES "users" ("id") ON DELETE RESTRICT ON UPDATE NO ACTION, CONSTRAINT "FK_f7bc54c404348288a0712cbd13e" FOREIGN KEY ("assignedTechnicianId") REFERENCES "users" ("id") ON DELETE RESTRICT ON UPDATE NO ACTION, CONSTRAINT "FK_319a96ff5c5dbc1b37e9f0f3102" FOREIGN KEY ("resolvedByTechnicianId") REFERENCES "users" ("id") ON DELETE RESTRICT ON UPDATE NO ACTION)`);
        await queryRunner.query(`INSERT INTO "temporary_service_requests"("id", "title", "description", "building", "room", "priority", "status", "resolutionNote", "version", "createdAt", "updatedAt", "categoryId", "requesterId", "assignedTechnicianId", "resolvedByTechnicianId") SELECT "id", "title", "description", "building", "room", "priority", "status", "resolutionNote", "version", "createdAt", "updatedAt", "categoryId", "requesterId", "assignedTechnicianId", "resolvedByTechnicianId" FROM "service_requests"`);
        await queryRunner.query(`DROP TABLE "service_requests"`);
        await queryRunner.query(`ALTER TABLE "temporary_service_requests" RENAME TO "service_requests"`);
        await queryRunner.query(`CREATE INDEX "idx_requests_created" ON "service_requests" ("createdAt") `);
        await queryRunner.query(`CREATE INDEX "idx_requests_technician_status" ON "service_requests" ("assignedTechnicianId", "status") `);
        await queryRunner.query(`CREATE INDEX "idx_requests_requester_status" ON "service_requests" ("requesterId", "status") `);
        await queryRunner.query(`DROP INDEX "idx_history_request"`);
        await queryRunner.query(`CREATE TABLE "temporary_request_history" ("id" integer PRIMARY KEY AUTOINCREMENT NOT NULL, "requestId" integer NOT NULL, "fromStatus" varchar(20), "toStatus" varchar(20) NOT NULL, "actorId" integer NOT NULL, "note" varchar(1000), "at" varchar(30) NOT NULL, CONSTRAINT "FK_d4b60ec9eedd78ad8c943c16626" FOREIGN KEY ("requestId") REFERENCES "service_requests" ("id") ON DELETE CASCADE ON UPDATE NO ACTION, CONSTRAINT "FK_b651f4e4470309d1f8105a17019" FOREIGN KEY ("actorId") REFERENCES "users" ("id") ON DELETE RESTRICT ON UPDATE NO ACTION)`);
        await queryRunner.query(`INSERT INTO "temporary_request_history"("id", "requestId", "fromStatus", "toStatus", "actorId", "note", "at") SELECT "id", "requestId", "fromStatus", "toStatus", "actorId", "note", "at" FROM "request_history"`);
        await queryRunner.query(`DROP TABLE "request_history"`);
        await queryRunner.query(`ALTER TABLE "temporary_request_history" RENAME TO "request_history"`);
        await queryRunner.query(`CREATE INDEX "idx_history_request" ON "request_history" ("requestId") `);
        await queryRunner.query(`DROP INDEX "uq_active_assignment"`);
        await queryRunner.query(`CREATE TABLE "temporary_assignments" ("id" integer PRIMARY KEY AUTOINCREMENT NOT NULL, "requestId" integer NOT NULL, "technicianId" integer NOT NULL, "assignedById" integer NOT NULL, "assignedAt" varchar(30) NOT NULL, "clearedAt" varchar(30), "clearedReason" varchar(500), CONSTRAINT "FK_9ec68b7179a1491a99605031c28" FOREIGN KEY ("requestId") REFERENCES "service_requests" ("id") ON DELETE CASCADE ON UPDATE NO ACTION, CONSTRAINT "FK_d3b965c1000021479be2d5a951e" FOREIGN KEY ("technicianId") REFERENCES "users" ("id") ON DELETE RESTRICT ON UPDATE NO ACTION, CONSTRAINT "FK_92bdf735ec66f531841846d5d9e" FOREIGN KEY ("assignedById") REFERENCES "users" ("id") ON DELETE RESTRICT ON UPDATE NO ACTION)`);
        await queryRunner.query(`INSERT INTO "temporary_assignments"("id", "requestId", "technicianId", "assignedById", "assignedAt", "clearedAt", "clearedReason") SELECT "id", "requestId", "technicianId", "assignedById", "assignedAt", "clearedAt", "clearedReason" FROM "assignments"`);
        await queryRunner.query(`DROP TABLE "assignments"`);
        await queryRunner.query(`ALTER TABLE "temporary_assignments" RENAME TO "assignments"`);
        await queryRunner.query(`CREATE UNIQUE INDEX "uq_active_assignment" ON "assignments" ("requestId") WHERE "clearedAt" IS NULL`);
        await queryRunner.query(`CREATE TABLE "temporary_feedback" ("id" integer PRIMARY KEY AUTOINCREMENT NOT NULL, "requestId" integer NOT NULL, "requesterId" integer NOT NULL, "technicianId" integer NOT NULL, "rating" integer NOT NULL, "comment" varchar(500), "createdAt" varchar(30) NOT NULL, CONSTRAINT "UQ_1a57162dc63be81ea414a50b2cd" UNIQUE ("requestId"), CONSTRAINT "chk_feedback_rating" CHECK ("rating" BETWEEN 1 AND 5), CONSTRAINT "FK_1a57162dc63be81ea414a50b2cd" FOREIGN KEY ("requestId") REFERENCES "service_requests" ("id") ON DELETE CASCADE ON UPDATE NO ACTION, CONSTRAINT "FK_467b193bb615d113ec1284fbbe2" FOREIGN KEY ("requesterId") REFERENCES "users" ("id") ON DELETE RESTRICT ON UPDATE NO ACTION, CONSTRAINT "FK_5a53a2631fb1551c4b1b7ac2bc9" FOREIGN KEY ("technicianId") REFERENCES "users" ("id") ON DELETE RESTRICT ON UPDATE NO ACTION)`);
        await queryRunner.query(`INSERT INTO "temporary_feedback"("id", "requestId", "requesterId", "technicianId", "rating", "comment", "createdAt") SELECT "id", "requestId", "requesterId", "technicianId", "rating", "comment", "createdAt" FROM "feedback"`);
        await queryRunner.query(`DROP TABLE "feedback"`);
        await queryRunner.query(`ALTER TABLE "temporary_feedback" RENAME TO "feedback"`);
        await queryRunner.query(`DROP INDEX "IDX_bb09d8cdd9aaf44f82db3caa1a"`);
        await queryRunner.query(`DROP INDEX "IDX_688d985f1d92bb70a5e4ad46e2"`);
        await queryRunner.query(`CREATE TABLE "temporary_technician_categories" ("technicianId" integer NOT NULL, "categoryId" integer NOT NULL, CONSTRAINT "FK_bb09d8cdd9aaf44f82db3caa1a4" FOREIGN KEY ("technicianId") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE, CONSTRAINT "FK_688d985f1d92bb70a5e4ad46e22" FOREIGN KEY ("categoryId") REFERENCES "categories" ("id") ON DELETE CASCADE ON UPDATE CASCADE, PRIMARY KEY ("technicianId", "categoryId"))`);
        await queryRunner.query(`INSERT INTO "temporary_technician_categories"("technicianId", "categoryId") SELECT "technicianId", "categoryId" FROM "technician_categories"`);
        await queryRunner.query(`DROP TABLE "technician_categories"`);
        await queryRunner.query(`ALTER TABLE "temporary_technician_categories" RENAME TO "technician_categories"`);
        await queryRunner.query(`CREATE INDEX "IDX_bb09d8cdd9aaf44f82db3caa1a" ON "technician_categories" ("technicianId") `);
        await queryRunner.query(`CREATE INDEX "IDX_688d985f1d92bb70a5e4ad46e2" ON "technician_categories" ("categoryId") `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP INDEX "IDX_688d985f1d92bb70a5e4ad46e2"`);
        await queryRunner.query(`DROP INDEX "IDX_bb09d8cdd9aaf44f82db3caa1a"`);
        await queryRunner.query(`ALTER TABLE "technician_categories" RENAME TO "temporary_technician_categories"`);
        await queryRunner.query(`CREATE TABLE "technician_categories" ("technicianId" integer NOT NULL, "categoryId" integer NOT NULL, PRIMARY KEY ("technicianId", "categoryId"))`);
        await queryRunner.query(`INSERT INTO "technician_categories"("technicianId", "categoryId") SELECT "technicianId", "categoryId" FROM "temporary_technician_categories"`);
        await queryRunner.query(`DROP TABLE "temporary_technician_categories"`);
        await queryRunner.query(`CREATE INDEX "IDX_688d985f1d92bb70a5e4ad46e2" ON "technician_categories" ("categoryId") `);
        await queryRunner.query(`CREATE INDEX "IDX_bb09d8cdd9aaf44f82db3caa1a" ON "technician_categories" ("technicianId") `);
        await queryRunner.query(`ALTER TABLE "feedback" RENAME TO "temporary_feedback"`);
        await queryRunner.query(`CREATE TABLE "feedback" ("id" integer PRIMARY KEY AUTOINCREMENT NOT NULL, "requestId" integer NOT NULL, "requesterId" integer NOT NULL, "technicianId" integer NOT NULL, "rating" integer NOT NULL, "comment" varchar(500), "createdAt" varchar(30) NOT NULL, CONSTRAINT "UQ_1a57162dc63be81ea414a50b2cd" UNIQUE ("requestId"), CONSTRAINT "chk_feedback_rating" CHECK ("rating" BETWEEN 1 AND 5))`);
        await queryRunner.query(`INSERT INTO "feedback"("id", "requestId", "requesterId", "technicianId", "rating", "comment", "createdAt") SELECT "id", "requestId", "requesterId", "technicianId", "rating", "comment", "createdAt" FROM "temporary_feedback"`);
        await queryRunner.query(`DROP TABLE "temporary_feedback"`);
        await queryRunner.query(`DROP INDEX "uq_active_assignment"`);
        await queryRunner.query(`ALTER TABLE "assignments" RENAME TO "temporary_assignments"`);
        await queryRunner.query(`CREATE TABLE "assignments" ("id" integer PRIMARY KEY AUTOINCREMENT NOT NULL, "requestId" integer NOT NULL, "technicianId" integer NOT NULL, "assignedById" integer NOT NULL, "assignedAt" varchar(30) NOT NULL, "clearedAt" varchar(30), "clearedReason" varchar(500))`);
        await queryRunner.query(`INSERT INTO "assignments"("id", "requestId", "technicianId", "assignedById", "assignedAt", "clearedAt", "clearedReason") SELECT "id", "requestId", "technicianId", "assignedById", "assignedAt", "clearedAt", "clearedReason" FROM "temporary_assignments"`);
        await queryRunner.query(`DROP TABLE "temporary_assignments"`);
        await queryRunner.query(`CREATE UNIQUE INDEX "uq_active_assignment" ON "assignments" ("requestId") WHERE "clearedAt" IS NULL`);
        await queryRunner.query(`DROP INDEX "idx_history_request"`);
        await queryRunner.query(`ALTER TABLE "request_history" RENAME TO "temporary_request_history"`);
        await queryRunner.query(`CREATE TABLE "request_history" ("id" integer PRIMARY KEY AUTOINCREMENT NOT NULL, "requestId" integer NOT NULL, "fromStatus" varchar(20), "toStatus" varchar(20) NOT NULL, "actorId" integer NOT NULL, "note" varchar(1000), "at" varchar(30) NOT NULL)`);
        await queryRunner.query(`INSERT INTO "request_history"("id", "requestId", "fromStatus", "toStatus", "actorId", "note", "at") SELECT "id", "requestId", "fromStatus", "toStatus", "actorId", "note", "at" FROM "temporary_request_history"`);
        await queryRunner.query(`DROP TABLE "temporary_request_history"`);
        await queryRunner.query(`CREATE INDEX "idx_history_request" ON "request_history" ("requestId") `);
        await queryRunner.query(`DROP INDEX "idx_requests_requester_status"`);
        await queryRunner.query(`DROP INDEX "idx_requests_technician_status"`);
        await queryRunner.query(`DROP INDEX "idx_requests_created"`);
        await queryRunner.query(`ALTER TABLE "service_requests" RENAME TO "temporary_service_requests"`);
        await queryRunner.query(`CREATE TABLE "service_requests" ("id" integer PRIMARY KEY AUTOINCREMENT NOT NULL, "title" varchar(100) NOT NULL, "description" varchar(1000) NOT NULL, "building" varchar(80) NOT NULL, "room" varchar(30) NOT NULL, "priority" varchar(10) NOT NULL, "status" varchar(20) NOT NULL, "resolutionNote" varchar(1000), "version" integer NOT NULL DEFAULT (1), "createdAt" varchar(30) NOT NULL, "updatedAt" varchar(30) NOT NULL, "categoryId" integer NOT NULL, "requesterId" integer NOT NULL, "assignedTechnicianId" integer, "resolvedByTechnicianId" integer, CONSTRAINT "chk_requests_priority" CHECK ("priority" IN ('LOW', 'MEDIUM', 'HIGH')), CONSTRAINT "chk_requests_status" CHECK ("status" IN ('OPEN', 'ASSIGNED', 'IN_PROGRESS', 'RESOLVED', 'CLOSED', 'CANCELLED')))`);
        await queryRunner.query(`INSERT INTO "service_requests"("id", "title", "description", "building", "room", "priority", "status", "resolutionNote", "version", "createdAt", "updatedAt", "categoryId", "requesterId", "assignedTechnicianId", "resolvedByTechnicianId") SELECT "id", "title", "description", "building", "room", "priority", "status", "resolutionNote", "version", "createdAt", "updatedAt", "categoryId", "requesterId", "assignedTechnicianId", "resolvedByTechnicianId" FROM "temporary_service_requests"`);
        await queryRunner.query(`DROP TABLE "temporary_service_requests"`);
        await queryRunner.query(`CREATE INDEX "idx_requests_requester_status" ON "service_requests" ("requesterId", "status") `);
        await queryRunner.query(`CREATE INDEX "idx_requests_technician_status" ON "service_requests" ("assignedTechnicianId", "status") `);
        await queryRunner.query(`CREATE INDEX "idx_requests_created" ON "service_requests" ("createdAt") `);
        await queryRunner.query(`DROP INDEX "IDX_688d985f1d92bb70a5e4ad46e2"`);
        await queryRunner.query(`DROP INDEX "IDX_bb09d8cdd9aaf44f82db3caa1a"`);
        await queryRunner.query(`DROP TABLE "technician_categories"`);
        await queryRunner.query(`DROP TABLE "feedback"`);
        await queryRunner.query(`DROP INDEX "uq_active_assignment"`);
        await queryRunner.query(`DROP TABLE "assignments"`);
        await queryRunner.query(`DROP INDEX "idx_history_request"`);
        await queryRunner.query(`DROP TABLE "request_history"`);
        await queryRunner.query(`DROP INDEX "idx_requests_requester_status"`);
        await queryRunner.query(`DROP INDEX "idx_requests_technician_status"`);
        await queryRunner.query(`DROP INDEX "idx_requests_created"`);
        await queryRunner.query(`DROP TABLE "service_requests"`);
        await queryRunner.query(`DROP TABLE "categories"`);
        await queryRunner.query(`DROP TABLE "users"`);
    }

}
