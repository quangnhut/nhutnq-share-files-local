---
name: implement-plan
description: Implement one feature of nhutnqShareFiles from its plan in .claude/plans/. Use when the user says "implement plan 04", "build the tray feature", "do the next plan", or names a feature from the README.
argument-hint: "<plan number or feature name, e.g. 04 or system-tray>"
---

# Implement a feature plan

1. **Find the plan.** Match `$ARGUMENTS` to a file in `.claude/plans/` by number or name. If it's empty, pick the lowest-numbered plan with unchecked steps whose **Depends on** plans are all done. Tell the user which one you picked.
2. **Load context.** Read `.claude/plans/00-overview.md`, the chosen plan, and every plan it depends on. Re-read the relevant rules (`lan-only-privacy.md` always, `file-server-security.md` for server work, `electron-architecture.md` for main/preload/renderer).
3. **Check prerequisites.** If a dependency isn't built yet, stop and say so instead of stubbing it.
4. **Work step by step.** For each unchecked step in the plan's **Steps**:
   - Write the test first when the step is testable in plain Node.
   - Implement the smallest change that passes.
   - Run `npm test` (and `npm run lint` once it exists).
   - Tick the step (`- [ ]` → `- [x]`) in the plan file.
5. **Verify.** Run through every **Acceptance criteria** item. For UI items, use the `run-dev` skill or list the exact manual steps for the user if you can't run Electron here (e.g. a headless Linux box).
6. **Report.** Say what changed (files), what was verified and how, and what's left or was skipped. Don't commit unless the user asks.

Stay inside the plan's scope. If the plan is wrong or missing something, say so and propose an edit to the plan instead of silently going off-plan.
