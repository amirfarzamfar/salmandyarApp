SET client_encoding = 'UTF8';
\pset pager off

\echo '=== nurse user ==='
SELECT "Id","UserName","Email","FirstName","LastName" FROM "AspNetUsers" WHERE "UserName"='09123456789';

\echo '=== care recipients where responsible nurse is the nurse OR any nurse ==='
SELECT cr."Id", cr."FirstName", cr."LastName", cr."ResponsibleNurseId"
FROM "CareRecipients" cr
WHERE cr."ResponsibleNurseId" IN (SELECT "Id"::text FROM "AspNetUsers" WHERE "UserName"='09123456789');

\echo '=== all care recipients with their responsible nurse name ==='
SELECT cr."Id", cr."FirstName", cr."ResponsibleNurseId", u."FirstName" AS nurse_first, u."UserName" AS nurse_user
FROM "CareRecipients" cr
LEFT JOIN "AspNetUsers" u ON u."Id" = cr."ResponsibleNurseId"
ORDER BY cr."Id" LIMIT 30;

\echo '=== patient medications with care recipient + responsible nurse ==='
SELECT pm."Id" AS med_id, pm."CareRecipientId", cr."ResponsibleNurseId", pm."MedicationName", pm."TotalQuantity", pm."DoseQuantity"
FROM "PatientMedications" pm
JOIN "CareRecipients" cr ON cr."Id" = pm."CareRecipientId"
ORDER BY pm."Id" LIMIT 50;

\echo '=== nearest doses (status=0 scheduled) per medication ==='
SELECT d."Id", d."PatientMedicationId", d."Status", d."ScheduledTime", d."ActualAdministrationAt", d."UpdatedAt"
FROM "MedicationDoses" d
ORDER BY d."Id" DESC LIMIT 40;
