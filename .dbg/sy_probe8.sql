SET client_encoding = 'UTF8';
\pset pager off

\echo '=== CareAssignments columns ==='
SELECT column_name, data_type FROM information_schema.columns WHERE table_schema='public' AND table_name='CareAssignments' ORDER BY ordinal_position;

\echo '=== CareAssignments rows ==='
SELECT * FROM "CareAssignments" ORDER BY "Id" DESC LIMIT 40;

\echo '=== doses grouped by care recipient (via medication) ==='
SELECT pm."CareRecipientId", COUNT(*) AS dose_count,
       MIN(d."Id") AS min_dose, MAX(d."Id") AS max_dose
FROM "MedicationDoses" d
JOIN "PatientMedications" pm ON pm."Id" = d."PatientMedicationId"
GROUP BY pm."CareRecipientId" ORDER BY pm."CareRecipientId";
