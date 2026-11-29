DELETE FROM "PatientMedications" WHERE "Id" IN (15, 16);

SELECT "Id", "Name" FROM "PatientMedications" WHERE "Name" IN ('DebugMedA','VerifyFixMed');
