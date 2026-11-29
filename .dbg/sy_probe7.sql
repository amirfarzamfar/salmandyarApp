SET client_encoding = 'UTF8';
\pset pager off

\echo '=== column data types for medication-related tables ==='
SELECT table_name, column_name, data_type
FROM information_schema.columns
WHERE table_schema='public'
  AND table_name IN ('MedicationDoses','MedicationInventoryTransactions','MedicationDoseStatusHistories','AuditLogs','PatientMedications','MedicationAlertHistories')
  AND data_type LIKE 'timestamp%'
ORDER BY table_name, column_name;

\echo '=== dose 481 / 473 / 466 history (who recorded) ==='
SELECT h."MedicationDoseId", h."Action", h."SourceType", h."ChangedByUserId", h."ChangedAtUtc"
FROM "MedicationDoseStatusHistories" h
WHERE h."MedicationDoseId" IN (481,473,466,465,464)
ORDER BY h."MedicationDoseId";

\echo '=== existing inventory transactions ==='
SELECT * FROM "MedicationInventoryTransactions" ORDER BY "Id" DESC LIMIT 10;

\echo '=== latest audit logs for medication ==='
SELECT "Id","UserId","Action","EntityId","CreatedAt" FROM "AuditLogs" WHERE "EntityName"='MedicationDose' ORDER BY "Id" DESC LIMIT 10;

\echo '=== doses belonging to care recipient 1 (nurse patient) ==='
SELECT d."Id", d."PatientMedicationId", d."Status", d."ScheduledTime"
FROM "MedicationDoses" d
JOIN "PatientMedications" pm ON pm."Id" = d."PatientMedicationId"
WHERE pm."CareRecipientId" = 1
ORDER BY d."Id" DESC LIMIT 20;
