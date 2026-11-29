SELECT "Id", "PatientId", "CaregiverId", "Status", "AssignmentType", "ShiftSlot", "StartDate", "EndDate"
FROM "CareAssignments"
WHERE "CaregiverId" = '9f7013df-6fd5-4ddd-9498-6b1b85e2e7a2';

SELECT "Id", "FirstName", "LastName" FROM "CareRecipients" WHERE "Id" IN (1,3,4,8);
