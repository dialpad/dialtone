---
name: pr-comments
description: The Dialtone repo's workflow for triaging and addressing GitHub pull request review comments from CodeRabbit and human reviewers. Use in the Dialtone repo when the user invokes $pr-comments, /pr-comments or address-review, or asks to handle review feedback, pull review comments or address CodeRabbit comments.
---

# Dialtone PR Comments

## Goal

Fetch real review comments, make a grounded fix plan, implement narrowly, validate, and reply only when safe.

## Trigger

- `$pr-comments` or `/pr-comments`
- `address-review` (`$address-review`), the older name for this workflow
- "pull review comments"
- "address CodeRabbit comments"
- "handle PR feedback"

## Required Context

- PR number or current branch PR.
- GitHub feedback from all three surfaces, each with `--paginate` (without it only the first 30 come back): inline comments and their IDs from `gh api --paginate repos/dialpad/dialtone/pulls/<PR>/comments`, review bodies from `gh api --paginate repos/dialpad/dialtone/pulls/<PR>/reviews`, and the conversation from `gh api --paginate repos/dialpad/dialtone/issues/<PR>/comments`.
- Target files and diffs.
- `.agents/resources/rule-map.md`
- Relevant validation from `.agents/resources/validation.md`

## Constraints

- Fetch actual inline comments and IDs, review bodies and conversation comments before planning.
- Plan before edits unless the user already approved a concrete plan.
- Keep fixes narrowly scoped to reviewer feedback.
- Do not post public replies until fixes are committed/pushed or the user explicitly asks for reply-only handling.
- If public writes fail or look risky, stop and ask before retrying.

## Workflow

1. Identify PR from input or current branch.
2. Fetch all three surfaces. Group actionable top-level inline comments by file and line, and list actionable items from review bodies (such as CodeRabbit's outside-diff findings) and the conversation separately.
3. Classify each item as code fix, test fix, clarification, duplicate, or needs user decision.
4. Present a plan with comment IDs, paths, proposed actions, and validation.
5. Read target files before editing.
6. Implement narrowly and run focused validation.
7. Commit/push when requested.
8. Reply with concise evidence: what changed, commit SHA when available, and validation.

## Done When

- Every actionable comment is fixed, answered, deferred with reason, or awaiting a user decision.
- Validation evidence is recorded.
- Public replies are posted only after the safe-write boundary is satisfied.

## Verification

- `node .agents/evals/run-skill-contract-evals.mjs`
- Focused validation selected from `.agents/resources/validation.md`

## References

- `.agents/resources/rule-map.md`
- `.agents/resources/validation.md`
