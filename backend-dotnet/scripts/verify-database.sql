USE workshopos;
SELECT MigrationId FROM __EFMigrationsHistory ORDER BY MigrationId;      -- expect 5
SELECT COUNT(*) AS tables_in_schema FROM information_schema.tables
  WHERE table_schema = 'workshopos';                                     -- expect 25 (24 + history)
SELECT table_name, table_rows FROM information_schema.tables
  WHERE table_schema = 'workshopos' ORDER BY table_name;
SELECT Id, Email, Role, Status FROM users;
SELECT Id, Name, Plan, Status, ExpiresAt, MaxUsers FROM companies;
SELECT TABLE_NAME, COLUMN_NAME, REFERENCED_TABLE_NAME, REFERENCED_COLUMN_NAME
  FROM information_schema.KEY_COLUMN_USAGE
  WHERE TABLE_SCHEMA = 'workshopos' AND REFERENCED_TABLE_NAME IS NOT NULL;  -- real foreign keys
