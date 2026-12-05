# ExamFlow — bug-fix report

All fixes were verified by running the API against a real database (27 automated checks) and by a clean `react-scripts build`.

## Critical bugs fixed
1. **Teacher could not create students, import students via CSV, update a student's password or reset it** — `teacherController.js` used `bcrypt` without importing it (server returned `bcrypt is not defined`).
2. **MCQ grading was wrong whenever "Shuffle options" was on (the default).** Options were shuffled for display but answers were graded against the original letters. Options are now shuffled per attempt with a stable seed, and the server maps the chosen slot back to the real option before grading. Refreshing/resuming no longer reshuffles.
3. **Refreshing the exam page restarted the timer.** The server now returns the *remaining* time (computed with the DB clock) and the previously saved answers; saving answers after time is up is rejected.
4. **Report card leaked correct answers** even when the teacher had disabled answer review. It now returns answers only when `allow_review` is on.
5. **Unresolved git merge conflict in README.md** (conflict markers committed) — resolved, kept the full README.

## Other fixes
- Exam screen: opening fullscreen was counted as a "window resize" cheat on every exam; countdown could fire submit twice (side effect inside a state updater); a failed submit left the student on a frozen screen; text answers typed just before time ran out were not saved; failed autosaves were never retried.
- Wrong login password caused a full page reload, so the "Invalid credentials" message never appeared (axios 401 interceptor).
- `schema.sql`: `institutions.logo_url` was `VARCHAR(512)` but logos are uploaded as base64 (upload failed) → `MEDIUMTEXT`. Deleting a class deleted all its students → now they become "Unassigned". Removed the sample admin row with an invalid password hash (use `npm run seed`).
  Existing databases: run `backend/migration_fix_existing_db.sql` once.
- Security / data isolation: teachers could grade other teachers' answers and add other teachers' questions to their exams; exam creation didn't verify class ownership; students could save answers to questions not in their exam; admin could approve/list teachers and students of other admins; teachers/students could read any institution; CSV question import trusted `subject_id`.
- Grading: marks are validated (0 … max); per-exam question marks override is respected everywhere; attempt becomes "evaluated" once graded.
- Publishing: equal scores now share a rank; ongoing attempts get a submitted time.
- Going live now requires at least one question; adding questions appends instead of renumbering.
- Admin students list hid students with no class (INNER JOIN); admin institution update could set the code to NULL; page `limit` is capped.
- Duplicate attempt on double-click start now resumes instead of erroring; IP header trimmed to column size.
