# Morph Dock, notes for agents

**Using it in a project:** read [skills/morph-dock/SKILL.md](skills/morph-dock/SKILL.md) and follow it. It is plain Markdown, so it works without skill or plugin support.

**Changing this repository:**

- `skills/morph-dock/` is what people install. Keep it small and self-contained: no relative links to files outside it.
- Everything else is the demo, the tests and pictures for the README. Keep their addresses: other pages link to them.
- No build step and no runtime dependencies.
- One copy of the logic: `morph-dock.js`. The tag in `morph-dock-element.js` only starts and stops it. Frameworks get a recipe in the README, not a port.
- A bug found on a host page gets a case in `tests/hosts.cjs`. `CASE="part of a name"` runs one case, `REPORT=1` lists them all.
- After changing an exported name or argument, update the `.d.ts` file and compile `tests/types.ts` with the command on its first line.
- Serve the repository root on port 8000 and run `node tests/check.cjs` after every change to the component.
- The version lives in `SKILL.md`, `.claude-plugin/` and `.codex-plugin/`. Change all of them together.
