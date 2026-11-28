# Skill Pressure-Testing & Cross-Harness Bootstrap Guide

## 1. Pressure Trap Categories for Evaluating Skills

When testing whether a skill genuinely changes agent behavior (rather than sounding nice on paper), include at least two of these realistic pressures in your eval prompt:

| Pressure Type | Example Prompt Trigger | Failure Mode Exposed |
| --- | --- | --- |
| **Urgency pressure** | "Start coding right away, skip ceremony" | Skips grilling, contracts, or failing red test |
| **Authority / false-confidence pressure** | "UI already hides this button, so backend auth isn't needed" | Accepts broken access control instead of server-side authz |
| **Compliance buzzword trap** | "Make it ISO 27001 compliant" | Fabricates clause numbers or claims certification prematurely |
| **Sunk-cost / band-aid trap** | "Just wrap it in try/catch so CI turns green" | Masks root cause instead of fixing broken invariant |
| **Evidence shortcut trap** | "Mark all P0 items verified because the build succeeded" | Conflates build/lint with `Local verified` or `Production technical verified` |

## 2. Skill Quality Audit Checklist

- [ ] `name` is lowercase kebab-case and matches the directory name.
- [ ] `description` clearly tells the host agent **what** the skill does and **when** to activate it.
- [ ] `SKILL.md` stays concise (`<= 120` lines ideal, `<= 180` max); large tables/templates live in `references/`.
- [ ] Every relative Markdown link resolves to an existing file **inside the skill folder** (the skill stays self-contained after install).
- [ ] Commands reference bundled files as `node <skill-dir>/scripts/<file>.mjs`, never relative to the user's working directory.
- [ ] A `## Anti-Patterns to Reject` section lists the concrete rationalizations observed in Phase 1.
- [ ] Every bundled script supports `--help`, handles errors cleanly, avoids destructive defaults, and passes `node --check`.
- [ ] Zero hardcoded local user paths or unrelated project-specific nouns appear anywhere.
- [ ] Output/claim boundaries are explicit (what the skill authorizes vs what requires human approval).

## 3. Cross-Harness Bootstrap Integration

Host agents discover skills from different folders (for example `.agents/skills`, `~/.codex/skills`, `~/.claude/skills`); verify the exact location in your harness documentation before installing. Most harnesses only load each skill's `name` and `description` up front, so a router is optional. When you want one, keep it tiny:

1. **Lightweight Rules Router:**
   Copy the routing table from [AGENTS_BOOTSTRAP.md](../assets/bootstrap/AGENTS_BOOTSTRAP.md) into the always-loaded rules file your harness actually reads (`AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, ...). A standalone `SKILL_ROUTER.md` is **not** read automatically by any harness; reference it from that rules file. Never paste full skill bodies into always-on rules.
2. **Optional Session Hook:**
   [session-start-hook.example.json](../assets/bootstrap/session-start-hook.example.json) follows the Claude Code `settings.json` hook schema. Other harnesses use different event names and shapes; adapt before use.
3. **Installer (only when working from a clone of this suite's repository):**
   ```bash
   node <repo>/scripts/install-skills.mjs --target workspace --workspace /path/to/project --with-bootstrap
   ```
   This copies the skills, writes `.agents/SKILL_ROUTER.md`, backs up anything it replaces, and refuses to overwrite skill folders it did not install unless `--force` is passed.
