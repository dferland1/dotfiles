---
name: review
description: Review code changes for reliability, scalability, and maintainability. Use when asked to review a diff, branch, commit, or PR, or when another skill (such as pr) needs a quality review. Read-only, no edits.
---

# Code review

Review the changes and report evidence-based findings. Do not edit files, commit, or push.

## 1. Find the change

- Follow repository instructions (`AGENTS.md`, `CLAUDE.md`).
- Use the target the user names. If none, diff the current branch against its base branch (`git diff <base>...HEAD`) and include uncommitted changes.
- Read the changed files in full, not only the diff hunks. Read callers and tests when a finding depends on them.

## 2. Check each area

- **Reliability:** Unhandled errors, missing input validation, race conditions, partial failures, retries or catch-alls that hide the root cause, and missing tests for failure paths. Check that the change fails in a clear and safe way.
- **Scalability:** Unbounded loops, N+1 queries, large in-memory data, blocking calls, and shared state. Check how the change behaves when load or data size grows.
- **Maintainability:** Unclear names, duplicated logic, needless abstraction, hidden coupling, missing tests, and comments that explain what instead of why. Check that the change matches local conventions and that a new reader can change it safely.

## 3. Report

Use this format:

```markdown
## Review

**Reliability:** <finding or "no concerns">
**Scalability:** <finding or "no concerns">
**Maintainability:** <finding or "no concerns">

### Findings

- `path:line` - <severity: blocker | should-fix | nit> - <problem, why it matters, suggested fix>
```

## Rules

- Base each finding on the code. Cite `path:line`.
- Write "no concerns" when you find none. Do not invent issues to fill a section.
- Rank findings by severity. Put blockers first.
- Separate in-scope problems from follow-ups. Do not propose unrelated refactors as blockers.
- State what you did not check, for example tests you did not run.
