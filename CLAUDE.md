# Working rules

Product: OPS Intelligence, live at https://opsintelligence.org. Owner: Baran. Independent audit: ChatGPT.

1. Improve what exists. Never restart, drop user changes, or remove a feature or its content to simplify.
2. Continue from the last commit, `PROGRESS.md` and `TEST_REGISTRY.md`. Do not re-analyse the project or repeat finished work. Read only the files a task touches.
3. Work in small packages. Run the tests a change affects. The full suite runs on GitHub Actions before each release.
4. Never weaken, skip or delete a test, and never refresh visual baselines just to pass.
5. Missing data is unknown, never zero. A financial total has one currency and says what it leaves out.
6. Never release while a security, data-loss or financial test fails. One release at a time, with a known rollback commit.
7. Database changes are additive, numbered in `migrations/`, idempotent, and state their rollback.
8. No secrets, customer data or personal e-mail addresses in the repository, logs or reports. Tests use synthetic data.
9. "Implemented" is not "verified". Say what was not tested with a real account or device.
10. After each package add one entry to `PROGRESS.md`: files, commit, test result, open problems, next task.

## When a test fails
The aim is not fewer tests, but not testing the same problem again and again.
1. Find the root cause and write down a hypothesis before running a failed test again. Use the Playwright trace, the error and its screenshot.
2. Name the kind of failure: passing connection trouble, unstable test, wrong test scenario, or product defect. "Flaky" alone is not a cause.
3. At most two evidence-based fixes per error. After each, run only the failing test and what the fix affects. No automatic repeats during development.
4. Still failing after two: record it under "Failures" in `TEST_REGISTRY.md` (error, files, evidence, attempts, commit), hand it to ChatGPT for independent audit, and continue with work that does not depend on it.
5. A critical security, financial or data-integrity failure keeps that change out of production until it is solved.
6. Keep long logs in GitHub Actions and the test records, not in the conversation. Do not re-read the output of passing tests.
