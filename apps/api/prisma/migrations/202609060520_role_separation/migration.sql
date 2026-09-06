ALTER TYPE "RoleName" RENAME TO "RoleName_legacy";

CREATE TYPE "RoleName" AS ENUM ('LEARNER', 'RECRUITER', 'UNIVERSITY_ADMIN');

ALTER TABLE "user_roles"
  ALTER COLUMN "role" TYPE "RoleName"
  USING (
    CASE "role"::text
      WHEN 'LEARNER' THEN 'LEARNER'::"RoleName"
      WHEN 'RECRUITER' THEN 'RECRUITER'::"RoleName"
      WHEN 'UNIVERSITY_ADMIN' THEN 'UNIVERSITY_ADMIN'::"RoleName"
      WHEN 'ADMIN' THEN 'UNIVERSITY_ADMIN'::"RoleName"
      ELSE 'UNIVERSITY_ADMIN'::"RoleName"
    END
  );

DROP TYPE "RoleName_legacy";
