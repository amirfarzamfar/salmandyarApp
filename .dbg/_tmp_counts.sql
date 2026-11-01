\echo === counts ===
SELECT
  (SELECT count(*) FROM "ServiceBenefits") AS benefits,
  (SELECT count(*) FROM "ServiceCoverageAreas") AS coverage,
  (SELECT count(*) FROM "ServiceTargetPatients") AS targets,
  (SELECT count(*) FROM "ServiceTestimonials") AS testimonials,
  (SELECT count(*) FROM "ServiceLandingOverrides") AS overrides,
  (SELECT count(*) FROM "CityServices") AS city_services;

\echo === overrides list ===
SELECT "Id","Slug" FROM "ServiceLandingOverrides" LIMIT 30;

\echo === care services ===
SELECT "Id","Title","IsActive" FROM "CareServices" ORDER BY "Id" LIMIT 30;
