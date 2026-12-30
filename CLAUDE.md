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
