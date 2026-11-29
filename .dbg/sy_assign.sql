SET client_encoding = 'UTF8';
\pset pager off

DELETE FROM "CareAssignments" WHERE "Id" = 'aaaaaaaa-0000-0000-0000-000000000001';

INSERT INTO "CareAssignments"
  ("Id","PatientId","CaregiverId","AssignmentType","ShiftSlot","StartDate","EndDate","Status","IsPrimaryCaregiver","Notes","CreatedAt","CreatedBy","LastModifiedAt")
VALUES
  ('aaaaaaaa-0000-0000-0000-000000000001', 8, '9f7013df-6fd5-4ddd-9498-6b1b85e2e7a2', 0, NULL,
   NOW() - INTERVAL '1 day', NOW() + INTERVAL '10 days', 0, true, 'debug temp assignment', NOW(), 'debug', NULL);

SELECT "Id","PatientId","CaregiverId","AssignmentType","Status","StartDate","EndDate" FROM "CareAssignments" WHERE "Id"='aaaaaaaa-0000-0000-0000-000000000001';
