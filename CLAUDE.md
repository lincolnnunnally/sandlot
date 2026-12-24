# CLAUDE.md

<!-- LPL-SHARED-AGENT-RULES:START -->
## Shared rules for every agent (short form)

1. **THE ONE RULE: build from what already exists.** Find it first, then improve it. Never recreate it. Planning too.
2. **Read before you change or claim.** Open every file you edit, this session. Not opened: say "not checked".
3. **Before building any capability,** check AppEngine `source-of-truth/module-catalog.md` and reuse the block.
4. **Change only what the task needs.** No renaming, restyling or rewriting of working code, copy or design.
5. **Every PR says** what it builds on and what it left unchanged.
6. **Mission, doctrine and product direction are Lincoln's.** Never invent or change them.
7. **Finish means live** (owner, 2026-12-07): merged to `main`, deployed, checked live, no PR of yours left open. If one
   cannot merge, name it, say why, and put any ask on his to-do list.
8. **Protect his decisions.** Trace the live switches and settings before editing. Keep the tests, contact and privacy
   safeguards. Changing a protected decision needs his recorded approval.
9. **Look up before you recommend; save before you end** (owner, 2026-12-21). Private repo
   `lincolnnunnally/life-produces-life-source-of-truth` (LPL): `_SOURCE_OF_TRUTH/ORGANIZATION_BRAIN.md`, then search the
   app's page in `knowledge/decisions/`. Do not re-ask what is settled; cannot open it: say so. Save each decision,
   result or lesson in the file that owns the topic, his marked `(owner, YYYY-MM-DD)`; no owner file: LPL
   `knowledge/inbox/`. An idea is not a decision. Nothing internal in a public repo, a public page or the Ideas app.
10. **Apply his change everywhere it applies** (owner, 2026-12-22), in the same piece of work. List what you left.

Full wording: AppEngine `source-of-truth/shared-agent-rules-full.md`. Which doc to read for a task: AppEngine
`source-of-truth/README.md`. Synced from AppEngine; edits made here are overwritten.
<!-- LPL-SHARED-AGENT-RULES:END -->

<!-- LPL-OWNER-ASKS:START -->
## Asks of Lincoln go on his to-do list (owner, 2026-11-01)

Only money, a credential or account only he can create, or a mission or product decision. It goes on
https://dashboard.unitedundergod.org/tasks, not only in chat; in chat, one line with its task id.

- **Check it live first, today:** still needed, no agent can do it, every step possible as written, nothing live breaks.
- **Add it** from AppEngine with `node scripts/owner-task.mjs add` (it needs `--verified-how`), then `check`, then merge.
- **Keep building without it** (owner, 2026-12-14). `blocker` is rare. When he has done it: `done <id>`.

Read AppEngine `source-of-truth/owner-task-queue.md` before adding one. Synced from AppEngine; edits here are overwritten.
<!-- LPL-OWNER-ASKS:END -->
