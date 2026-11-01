\echo === ServiceSeoProfiles ===
SELECT sp."Id", sp."ServiceDefinitionId", sp."Slug", sp."DisplayOrder", sd."Title" AS svc
FROM "ServiceSeoProfiles" sp
LEFT JOIN "ServiceDefinitions" sd ON sd."Id" = sp."ServiceDefinitionId"
ORDER BY sp."DisplayOrder", sp."Id";

\echo === ServiceDefinitions ===
SELECT "Id", "Code", "Title", "IsActive" FROM "ServiceDefinitions" ORDER BY "Id";

\echo === WebMenuItems ===
SELECT "Id", "MenuId", "ParentId", "Title", "LinkType", "LinkUrl", "TargetId", "TargetSlug"
FROM "WebMenuItems" ORDER BY "MenuId", "ParentId", "DisplayOrder", "Id";

\echo === Articles (service link) ===
SELECT "Id", "Title", "Status", "ServiceDefinitionId" FROM "Articles" ORDER BY "Id" DESC LIMIT 20;
