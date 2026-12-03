@AGENTS.md

## Code review before every commit

Before every `git commit`, run a thorough code review of exactly what is being committed. This is enforced: `.claude/hooks/require-review.sh` blocks `git commit` until the staged diff has been reviewed, and any change to the staged diff after the review blocks it again.

1. Stage the changes with `git add` (not `git commit -a`, which the hook refuses).
2. Review the staged diff (`git diff --cached`) with the `/code-review` skill at `high` or above, reading the surrounding code, not just the diff. Check:
   - correctness and edge cases;
   - security and privacy (reveal links must never expose contact details or other people's pairings);
   - data loss;
   - accessibility (WCAG 2.1 AA);
   - performance;
   - tests for risky logic;
   - anything in `DECISIONS.md` the change contradicts.
3. Fix every real finding, re-stage, and re-review what changed. Report anything left unfixed to the user before committing.
4. Run `npm run typecheck`, `npm run lint` and the tests that cover the change.
5. Record the review, then commit:

   ```bash
   git diff --cached | shasum -a 256 | cut -d' ' -f1 > "$(git rev-parse --git-path claude-review-ok)"
   ```

Only write that record after the review above has actually been done for this exact diff.
