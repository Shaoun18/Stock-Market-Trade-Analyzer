
* **Managed policy** — the org-level file your platform team controls. You can't exclude this file on its own. But a session skips it if CLAUDE.md loading is off, as it is with `--bare`. So enforce hard org rules with a deny rule or hook in [managed settings](https://code.claude.com/docs/en/managed-settings) instead.
* **User** — your personal preferences that follow you across every project on your machine, in `~/.claude/CLAUDE.md`.
* **Project** — the `CLAUDE.md` file shared with your team, checked into the repo.
* **Local** — your personal notes for this one repository only, in `CLAUDE.local.md`. Add it to `.gitignore` so it isn't committed.
