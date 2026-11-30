# Codemods

Run when a codemod or migration script is in the diff.

- Check the diff against the codemod rules in `.agents/skills/migration-work/SKILL.md` (Codemod behavior): rendered behavior kept unless the guide documents the change, owned markup only, authored values kept, uncertain input left unchanged through every pass with a diagnostic, spreads skipped, a second run that leaves the files unchanged, a fixture per case.
- Also check what the rules do not cover: edits do not overlap, and stage order, dry-run behavior and the supported entry points match the migration guide.
