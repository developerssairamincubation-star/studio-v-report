CREATE INDEX idx_submissions_assignment  ON submissions (assignment_id);
CREATE INDEX idx_submissions_student     ON submissions (student_id);
CREATE INDEX idx_submissions_status      ON submissions (status);
CREATE INDEX idx_eval_results_submission ON evaluation_results (submission_id);
CREATE INDEX idx_grades_submission       ON teacher_grades (submission_id);
CREATE INDEX idx_grades_teacher          ON teacher_grades (teacher_id);
CREATE INDEX idx_notifications_user      ON notifications (user_id, created_at DESC);
CREATE INDEX idx_notifications_unread    ON notifications (user_id) WHERE is_read = FALSE;
