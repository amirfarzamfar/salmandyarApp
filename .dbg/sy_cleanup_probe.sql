SELECT "Id", "Name", "CareRecipientId", "StartDate"
FROM "PatientMedications"
WHERE "Name" IN ('DebugMedA','VerifyFixMed');

SELECT "Id", "PatientId", "CaregiverId", "Status", "AssignmentType", "ShiftSlot", "StartDate", "EndDate"
FROM "CareAssignments"
WHERE "Id" = 'aaaaaaaa-0000-0000-0000-000000000001';

SELECT "Id", "Status", "AdministrationOutcome", "TimingStatus", "ActualAdministrationAt", "TakenAt", "UpdatedAt"
FROM "MedicationDoses"
WHERE "Id" IN (482,483,485);
