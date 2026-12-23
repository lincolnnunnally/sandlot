# CLAUDE.md

<!-- LPL-SHARED-AGENT-RULES:START -->
## Shared rules for every agent — read before anything else

Claude Code, Codex, Cursor, Copilot, Grok, Gemini and any other agent working in this repo.
These load automatically at the start of every session, so they apply before any other doc is read.

1. **THE ONE RULE: build from what already exists.** First find what's already built and move forward
   from it. Improve what's there; never recreate it. Build new only when nothing covers the need. This
   binds planning as much as building: no one proposes a fresh path before checking the existing one.
2. **Read before you change or claim.** Open and read every file you are about to edit, in this session.
   Never describe a file, repo, setting or doc you have not opened; say "not checked" instead. A guess
   with a disclaimer is still a guess.
3. **Check the Module Catalog before building any capability.** `lincolnnunnally/AppEngine` →
   `source-of-truth/module-catalog.md`. If a block covers it, reuse that block.
4. **Fit the task into the whole; never reshape the whole around the task.** Change only what the task
   needs. Do not rename, restructure, restyle or rewrite working code, copy or design outside it. If the
   task seems to need that, stop and say why in the PR instead of doing it.
5. **Say how it fits.** Every PR description names what existing code or module it builds on and what it
   deliberately left unchanged.
6. **Mission, doctrine and product direction are Lincoln's.** Take them from
   `lincolnnunnally/life-produces-life-source-of-truth`; never invent or change them.
7. **Finish means live; leave nothing open** (owner, 2026-12-07). Work is not done at a draft, a branch or
   an open PR. Before you end: merge your PR to `main`, see it deployed, and check the live result. Merge
   or close every PR you opened. If one truly cannot merge (a check you cannot fix, or it waits on money,
   a credential or a decision of Lincoln's), name the PR, say why, and put the ask on his to-do list.

8. **Preserve explicit owner decisions.** Trace the deployed entry point, switches, stored settings and scheduled overrides before editing. Reuse the application’s authoritative policy. Protect it with behavior tests and trusted review of changes to those tests and CI. Record explicit owner authorization before changing a protected decision. Report conflicts and keep contact and privacy safeguards in place.
9. **Start from what we already know; write down what you learned** (owner, 2026-12-21). Before your first
   recommendation, read `lincolnnunnally/life-produces-life-source-of-truth` (private)
   `_SOURCE_OF_TRUTH/ORGANIZATION_BRAIN.md`, and look the topic up in its `knowledge/decisions/` (Lincoln's dated
   decisions, one page per app). Do not re-ask or re-propose what is settled. If he seems to be changing a
   decision, say which one. If you cannot open that repo, say so. Before you end, put each new decision, result
   or lesson in the file that owns the topic, marking his decisions `(owner, YYYY-MM-DD)` so the lookup finds
   them; if no file owns it, add a note to its `knowledge/inbox/`. An idea is not a decision until he says so.
   Internal discussion never goes into a public repo, a public page or the Ideas app.
10. **Apply his change everywhere it applies** (owner, 2026-12-22). When Lincoln corrects or changes one thing,
   look for the same thing in every email, screen, note, doc and app it applies to, and change those too in the
   same piece of work. This widens rule 4 for that change only. List anything you found and left, and why.

This block is synced from `lincolnnunnally/AppEngine` `source-of-truth/shared-agent-rules.md`.
Edit it there, then run `npm run agent-rules:sync -- <repo dir>`; edits made here are overwritten.
<!-- LPL-SHARED-AGENT-RULES:END -->

<!-- LPL-OWNER-ASKS:START -->
## Asks of Lincoln go on his to-do list (owner request, 2026-11-01; reaffirmed 2026-11-04)

Anything only Lincoln can do goes on his to-do list at
https://dashboard.unitedundergod.org/tasks, **not only in your chat reply**. Chat asks get buried. That
means money, a credential only he can create, an account only he can open, a mission or product
decision, or a hand step no agent can do.

0. **Check it first.** Confirm against the real thing, today, that the ask is still needed, that no agent
   can do it, that every step is possible as written (Vercel Sensitive vars can't be shown), that no step can
   break something live, and that the link opens the right page. Lincoln caught a harmful ask on 2026-11-06.
   The CLI refuses an ask without `--verified-how "<what you checked>"`.
1. **Add it.** The list lives in `source-of-truth/owner-tasks.json` in the AppEngine repo
   (`lincolnnunnally/AppEngine`; attach it with `add_repo` if this session doesn't have it):
   `node scripts/owner-task.mjs add --app <slug> --title "..." --why "..." --step "..." --kind <money|credential|decision|account|other> --priority <recommended|optional|blocker> --link <url> --by "<you>" --source "<repo PR>" --verified-how "<what you checked, live>"`,
   then `node scripts/owner-task.mjs check`, then open a PR and merge it to `main`. If you hold
   `APP_ENGINE_TASKS_TOKEN`, you can instead POST it to `/api/engine/owner-tasks` (instant).
2. **His work adds to ours; it never holds it up** (owner, 2026-12-14). Keep building without it and never
   report an app as "blocked on Lincoln" for a call, post or test piece. `blocker` is rare: a real person is
   waiting on him now, or a live product cannot take money or run without a key only he can create.
3. **Say it once.** In chat, name the ask in one line with its task id.
4. **Check before you finish.** Before ending any reply that asks Lincoln for something, make sure
   every ask in it has a task id on the list.
5. **Close the loop.** When you verify he finished it, mark it done
   (`node scripts/owner-task.mjs done <id>`).

Full rules: AppEngine `source-of-truth/owner-task-queue.md`.

This block is synced from `lincolnnunnally/AppEngine` `source-of-truth/shared-owner-ask-rules.md`.
Edit it there, then run `npm run agent-rules:sync -- <repo dir>`; edits made here are overwritten.
<!-- LPL-OWNER-ASKS:END -->
