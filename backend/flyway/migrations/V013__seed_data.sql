-- =============================================================================
-- Project   : VideoEval — AI-Powered Student Video Evaluation Platform
-- Migration : V013__seed_data.sql
-- Purpose   : Development / staging seed data for Domains 1–3
-- Run order : 13 of 13  (last — all tables must exist)
-- Depends on: V003 through V012
-- =============================================================================
--
-- WHAT THIS FILE DOES:
--   Inserts the minimum data needed to boot the application and begin
--   testing Domains 1–3 immediately after a fresh database setup.
--
--   Seeded records:
--     1. One demo institution  ("VideoEval Demo School")
--     2. One super_admin user  (platform operator)
--     3. One admin user        (principal of the demo institution)
--     4. Two staff users       (a coordinator and a subject teacher)
--     5. Two student users
--     6. One classroom         (coordinator owns it; subject teacher is a member)
--     7. classroom_members     (teacher + 2 students enrolled)
--     8. One assignment        (with a 3-criterion rubric)
--     9. Three rubric_criteria (40% / 35% / 25% = 100%)
--
-- IDEMPOTENCY:
--   The entire seed is wrapped in a DO $$ block that checks whether the
--   institutions table already has rows. If it does, the seed is skipped.
--   This makes it safe to run on any environment — it will not double-insert.
--
-- ⚠ SECURITY NOTICE:
--   All passwords below are bcrypt hashes of hardcoded DEV-ONLY values.
--   These passwords are published in this repository and MUST be changed
--   before any production or staging deployment.
--   Run: python -c "import bcrypt; print(bcrypt.hashpw(b'NewPassword1!', bcrypt.gensalt(12)).decode())"
--
--   DEV CREDENTIALS (change immediately in non-local environments):
--     super_admin  →  superadmin@videoeval.dev  / VideoEval@SuperAdmin1
--     admin        →  admin@demoschool.edu       / VideoEval@Admin1
--     coordinator  →  teacher.coord@demoschool.edu / VideoEval@Teacher1
--     teacher      →  teacher.math@demoschool.edu  / VideoEval@Teacher1
--     student 1    →  student1@demoschool.edu      / VideoEval@Student1
--     student 2    →  student2@demoschool.edu      / VideoEval@Student1
--
-- HOW TO REGENERATE BCRYPT HASHES (Python):
--   import bcrypt
--   bcrypt.hashpw(b'VideoEval@SuperAdmin1', bcrypt.gensalt(rounds=12)).decode()
-- =============================================================================

DO $$
DECLARE
    -- UUIDs are declared as variables so we can cross-reference them
    -- when inserting related records (classroom needs coordinator_id, etc.)
    v_institution_id    UUID;
    v_super_admin_id    UUID;
    v_admin_id          UUID;
    v_coordinator_id    UUID;
    v_teacher_id        UUID;
    v_student1_id       UUID;
    v_student2_id       UUID;
    v_classroom_id      UUID;
    v_assignment_id     UUID;

BEGIN

    -- -----------------------------------------------------------------------
    -- IDEMPOTENCY GUARD
    -- -----------------------------------------------------------------------
    -- If the institutions table already has rows, this database has already
    -- been seeded. Skip the entire block to prevent duplicate data.
    IF EXISTS (SELECT 1 FROM institutions LIMIT 1) THEN
        RAISE NOTICE 'SEED SKIPPED: institutions table already contains data. '
                     'Drop and recreate the database to re-seed.';
        RETURN;
    END IF;

    RAISE NOTICE '=== VideoEval Seed Data: Starting Domain 1-3 seed ===';


    -- =======================================================================
    -- DOMAIN 1 — Auth & Identity
    -- =======================================================================

    -- -----------------------------------------------------------------------
    -- 1. Institution
    -- -----------------------------------------------------------------------
    -- The root tenant record. All users and classrooms below belong to this.
    -- domain = 'demoschool.edu' restricts staff registration to @demoschool.edu
    -- addresses. Students are invitation-only so they are unaffected.
    INSERT INTO institutions (id, name, domain, is_active)
    VALUES (
        gen_random_uuid(),
        'VideoEval Demo School',
        'demoschool.edu',   -- only @demoschool.edu emails can self-register as staff
        TRUE
    )
    RETURNING id INTO v_institution_id;

    RAISE NOTICE 'Institution created: % (id: %)', 'VideoEval Demo School', v_institution_id;


    -- -----------------------------------------------------------------------
    -- 2. Super Admin  (institution_id = NULL — spans all tenants)
    -- -----------------------------------------------------------------------
    -- The platform operator account. One per deployment.
    -- Can manage all institutions, all users, and AI prompt templates.
    INSERT INTO users (
        id, institution_id, email, password_hash, full_name,
        role, is_active, is_email_verified
    )
    VALUES (
        gen_random_uuid(),
        NULL,                           -- super_admin spans all institutions
        'superadmin@videoeval.dev',
        -- DEV ONLY: bcrypt of 'VideoEval@SuperAdmin1' — CHANGE IN PRODUCTION
        '$2b$12$krQ703hOq5kwxR.sEG2biuqr1jxWtETUE5WCTIPQDmj.f9iiypNnS',
        'Platform Super Admin',
        'super_admin',
        TRUE,
        TRUE                            -- email pre-verified for dev seed
    )
    RETURNING id INTO v_super_admin_id;

    -- Now that the super_admin exists, backfill the institution's created_by
    UPDATE institutions
    SET created_by = v_super_admin_id,
        updated_by = v_super_admin_id
    WHERE id = v_institution_id;

    RAISE NOTICE 'Super admin created: superadmin@videoeval.dev (id: %)', v_super_admin_id;


    -- -----------------------------------------------------------------------
    -- 3. Admin (Principal of Demo School)
    -- -----------------------------------------------------------------------
    -- Institution-level admin. Can view all classrooms and grades in their school.
    -- Cannot create classrooms.
    INSERT INTO users (
        id, institution_id, email, password_hash, full_name,
        role, is_active, is_email_verified, created_by, updated_by
    )
    VALUES (
        gen_random_uuid(),
        v_institution_id,
        'admin@demoschool.edu',
        -- DEV ONLY: bcrypt of 'VideoEval@Admin1' — CHANGE IN PRODUCTION
        '$2b$12$shmYao7fSOuMJNLKJ5Eoa.Nla.uF471tJ6ICCoENbaMv/WPKO68x.',
        'Demo School Principal',
        'admin',
        TRUE,
        TRUE,
        v_super_admin_id,               -- created by super_admin
        v_super_admin_id
    )
    RETURNING id INTO v_admin_id;

    RAISE NOTICE 'Admin created: admin@demoschool.edu (id: %)', v_admin_id;


    -- -----------------------------------------------------------------------
    -- 4. Class Coordinator (Primary Teacher)
    -- -----------------------------------------------------------------------
    -- Staff user who will create and own the demo classroom below.
    -- Has full control over the classroom they coordinate.
    INSERT INTO users (
        id, institution_id, email, password_hash, full_name,
        role, is_active, is_email_verified, created_by, updated_by
    )
    VALUES (
        gen_random_uuid(),
        v_institution_id,
        'teacher.coord@demoschool.edu',
        -- DEV ONLY: bcrypt of 'VideoEval@Teacher1' — CHANGE IN PRODUCTION
        '$2b$12$vwUs4AoBijHM0JidO0k9YekiWa6gACIYOhSzKhybCYGS/5MCmCiNi',
        'Ms. Priya Sharma',
        'staff',
        TRUE,
        TRUE,
        v_admin_id,                     -- created by the admin (principal)
        v_admin_id
    )
    RETURNING id INTO v_coordinator_id;

    RAISE NOTICE 'Coordinator created: teacher.coord@demoschool.edu (id: %)', v_coordinator_id;


    -- -----------------------------------------------------------------------
    -- 5. Subject Teacher (will be added as a classroom member)
    -- -----------------------------------------------------------------------
    -- Another staff user who will be added as a 'teacher' member of the classroom.
    -- In a real school, this would be a subject teacher (e.g. Maths teacher
    -- added to the same classroom that the coordinator (homeroom teacher) runs).
    INSERT INTO users (
        id, institution_id, email, password_hash, full_name,
        role, is_active, is_email_verified, created_by, updated_by
    )
    VALUES (
        gen_random_uuid(),
        v_institution_id,
        'teacher.math@demoschool.edu',
        -- DEV ONLY: bcrypt of 'VideoEval@Teacher1' — CHANGE IN PRODUCTION
        '$2b$12$vwUs4AoBijHM0JidO0k9YekiWa6gACIYOhSzKhybCYGS/5MCmCiNi',
        'Mr. Arjun Nair',
        'staff',
        TRUE,
        TRUE,
        v_admin_id,
        v_admin_id
    )
    RETURNING id INTO v_teacher_id;

    RAISE NOTICE 'Subject teacher created: teacher.math@demoschool.edu (id: %)', v_teacher_id;


    -- -----------------------------------------------------------------------
    -- 6. Students
    -- -----------------------------------------------------------------------
    -- Two student accounts. In production, students register via invitation
    -- tokens (student_invitations). These are created directly here for dev
    -- convenience — skip the full invitation flow.
    INSERT INTO users (
        id, institution_id, email, password_hash, full_name,
        role, is_active, is_email_verified
        -- created_by is NULL: students self-register via invitation (simulated here)
    )
    VALUES (
        gen_random_uuid(),
        v_institution_id,
        'student1@demoschool.edu',
        -- DEV ONLY: bcrypt of 'VideoEval@Student1' — CHANGE IN PRODUCTION
        '$2b$12$GCBbigAseqFuV/BadrZDbeJFNnIWftOZyKRh2BNwybGkyk/5ZkYsW',
        'Riya Kapoor',
        'student',
        TRUE,
        TRUE
    )
    RETURNING id INTO v_student1_id;

    INSERT INTO users (
        id, institution_id, email, password_hash, full_name,
        role, is_active, is_email_verified
    )
    VALUES (
        gen_random_uuid(),
        v_institution_id,
        'student2@demoschool.edu',
        -- DEV ONLY: bcrypt of 'VideoEval@Student1' — CHANGE IN PRODUCTION
        '$2b$12$GCBbigAseqFuV/BadrZDbeJFNnIWftOZyKRh2BNwybGkyk/5ZkYsW',
        'Karan Mehta',
        'student',
        TRUE,
        TRUE
    )
    RETURNING id INTO v_student2_id;

    RAISE NOTICE 'Students created: student1 (id: %), student2 (id: %)', v_student1_id, v_student2_id;


    -- =======================================================================
    -- DOMAIN 2 — Classrooms & Enrollment
    -- =======================================================================

    -- -----------------------------------------------------------------------
    -- 7. Classroom
    -- -----------------------------------------------------------------------
    -- A demo classroom coordinated by Ms. Priya Sharma.
    -- join_code is set to a fixed value for easy dev testing.
    -- In production, generate this randomly server-side.
    INSERT INTO classrooms (
        id, coordinator_id, institution_id,
        name, subject_code, description,
        join_code, status,
        created_by, updated_by
    )
    VALUES (
        gen_random_uuid(),
        v_coordinator_id,
        v_institution_id,
        'Class 10-A — Science 2025-26',
        'SCI-10A',
        'Secondary school science classroom for academic year 2025-26. '
        'Students will record short video presentations on topics from the '
        'Physics, Chemistry, and Biology curriculum.',
        'DEMO01',       -- fixed join code for dev; generate randomly in production
        'active',
        v_coordinator_id,   -- coordinator created the classroom
        v_coordinator_id
    )
    RETURNING id INTO v_classroom_id;

    RAISE NOTICE 'Classroom created: "Class 10-A" (id: %, join_code: DEMO01)', v_classroom_id;


    -- -----------------------------------------------------------------------
    -- 8. Classroom Members
    -- -----------------------------------------------------------------------
    -- Add the subject teacher as a 'teacher' member.
    -- The coordinator (Ms. Priya Sharma) is NOT added here —
    -- she is tracked via classrooms.coordinator_id.
    INSERT INTO classroom_members (classroom_id, user_id, role, invited_by)
    VALUES (v_classroom_id, v_teacher_id, 'teacher', v_coordinator_id);

    -- Enroll both students.
    -- In production these rows are created when students accept their
    -- invitation. Here we create them directly for dev convenience.
    INSERT INTO classroom_members (classroom_id, user_id, role, invited_by)
    VALUES (v_classroom_id, v_student1_id, 'student', v_coordinator_id);

    INSERT INTO classroom_members (classroom_id, user_id, role, invited_by)
    VALUES (v_classroom_id, v_student2_id, 'student', v_coordinator_id);

    RAISE NOTICE 'Classroom members enrolled: 1 teacher + 2 students';


    -- =======================================================================
    -- DOMAIN 3 — Assignments
    -- =======================================================================

    -- -----------------------------------------------------------------------
    -- 9. Assignment
    -- -----------------------------------------------------------------------
    -- A published sample assignment for immediate testing of the video
    -- submission and AI evaluation flows.
    --
    -- NOTE: description is the text sent to Gemini. It must be specific
    -- and detailed — this seed shows the expected quality level.
    INSERT INTO assignments (
        id,
        classroom_id,
        created_by,
        updated_by,
        title,
        description,
        total_marks,
        status,
        deadline,
        allow_resubmission,
        weight_content_relevance,
        weight_factual_accuracy,
        weight_visual_relevance
        -- published_at and original_deadline will be set by triggers
        -- when we UPDATE status to 'published' below
    )
    VALUES (
        gen_random_uuid(),
        v_classroom_id,
        v_coordinator_id,
        v_coordinator_id,
        'Unit 3: Climate Change & Its Global Impact',
        -- This description is passed to Gemini. Keep it detailed and instructional.
        'Students must record a 3–5 minute video presentation covering the '
        'following three topics: '
        '(1) The primary causes of climate change, including greenhouse gas '
        'emissions, deforestation, and industrial activity — with at least two '
        'specific examples of contributing gases and their sources. '
        '(2) The measurable impacts of climate change on global ecosystems: '
        'rising sea levels, polar ice melt, coral bleaching, and species '
        'migration. Students should reference at least one recent scientific '
        'report or statistic. '
        '(3) Viable solutions and mitigation strategies: renewable energy '
        'transition, carbon capture technology, international policy frameworks '
        '(Paris Agreement), and individual behavioural changes. '
        'Visual aids (diagrams, charts, infographics) should be used to '
        'support the explanations.',
        100,            -- total marks
        'draft',        -- start as draft; trigger sets published_at when published
        NOW() + INTERVAL '14 days',   -- deadline: 14 days from seed time
        TRUE,           -- allow resubmissions
        50.00,          -- 50% weight: content relevance
        30.00,          -- 30% weight: factual accuracy
        20.00           -- 20% weight: visual relevance (sum = 100.00)
    )
    RETURNING id INTO v_assignment_id;

    -- Publish the assignment.
    -- This fires two triggers:
    --   trg_assignments_capture_original_deadline → sets original_deadline = deadline
    --   trg_assignment_published_at               → sets published_at = NOW()
    UPDATE assignments
    SET    status     = 'published',
           updated_by = v_coordinator_id
    WHERE  id = v_assignment_id;

    RAISE NOTICE 'Assignment created and published: "Unit 3: Climate Change" (id: %)', v_assignment_id;


    -- -----------------------------------------------------------------------
    -- 10. Rubric Criteria  (3 criteria summing to 100%)
    -- -----------------------------------------------------------------------
    -- These are inserted in a single transaction with DEFERRABLE constraint,
    -- so the weight validation trigger fires at COMMIT, not per-row.
    -- sort_order controls the display and prompt serialisation order.

    INSERT INTO rubric_criteria (assignment_id, name, description, weight_percentage, sort_order)
    VALUES
    (
        v_assignment_id,
        'Causes of Climate Change',
        'Student correctly identifies the main drivers of climate change: '
        'greenhouse gas emissions (CO₂, CH₄, N₂O), deforestation, and '
        'industrial agriculture. Must name at least two specific gases and '
        'explain the mechanism (greenhouse effect). Award full marks for '
        'accurate, detailed explanation with examples.',
        40.00,  -- 40% of the content relevance score
        1       -- shown first in rubric display and Gemini prompt
    ),
    (
        v_assignment_id,
        'Impacts on Global Ecosystems',
        'Student describes measurable consequences of climate change: '
        'sea-level rise, Arctic/Antarctic ice melt, coral reef bleaching, '
        'and shifts in species distribution. Should reference at least one '
        'quantitative statistic (e.g. "global temperatures have risen 1.1°C '
        'since pre-industrial times"). Deduct marks for vague or unsupported claims.',
        35.00,  -- 35% of the content relevance score
        2
    ),
    (
        v_assignment_id,
        'Solutions and Mitigation Strategies',
        'Student proposes concrete, realistic solutions: transition to renewable '
        'energy (solar, wind), carbon capture and storage, international climate '
        'agreements (Paris Agreement, net-zero pledges), and individual-level '
        'actions (diet, transport, consumption). Should explain WHY each solution '
        'helps, not just list them. Award full marks for nuanced discussion.',
        25.00,  -- 25% of the content relevance score (40 + 35 + 25 = 100.00)
        3
    );

    RAISE NOTICE 'Rubric criteria created: 3 criteria (40 + 35 + 25 = 100%%)';


    -- =======================================================================
    -- SEED COMPLETE
    -- =======================================================================
    RAISE NOTICE '';
    RAISE NOTICE '=== VideoEval Seed Data: Complete ===';
    RAISE NOTICE '';
    RAISE NOTICE 'Summary:';
    RAISE NOTICE '  Institution  : VideoEval Demo School  (id: %)', v_institution_id;
    RAISE NOTICE '  Super Admin  : superadmin@videoeval.dev';
    RAISE NOTICE '  Admin        : admin@demoschool.edu';
    RAISE NOTICE '  Coordinator  : teacher.coord@demoschool.edu';
    RAISE NOTICE '  Teacher      : teacher.math@demoschool.edu';
    RAISE NOTICE '  Student 1    : student1@demoschool.edu';
    RAISE NOTICE '  Student 2    : student2@demoschool.edu';
    RAISE NOTICE '  Classroom    : Class 10-A — Science 2025-26  (join_code: DEMO01)';
    RAISE NOTICE '  Assignment   : Unit 3: Climate Change  (status: published)';
    RAISE NOTICE '';
    RAISE NOTICE '⚠ CHANGE ALL DEV PASSWORDS BEFORE DEPLOYING TO ANY SHARED ENVIRONMENT.';

END $$;
