#!/usr/bin/env node
// PreToolUse hook. Only active when the session was started with DESIGN_PARTNER=1
// (the design launcher scripts set it). In that mode:
//   - file edits are allowed only inside docs/ and CLAUDE.md, plus workflow/builder.json (who builds)
//   - shell commands are blocked
// Exit code 2 blocks the tool call and shows the message to Claude.
// Any other session (threads, the coordinator, the reviewer) is unaffected.
//
// The file is .cjs so that Node runs it the same way in a project whose package.json says
// "type": "module". Claude Code lets the tool call through when a hook crashes, so in design
// partner mode every error here blocks (exit 2) instead.

if (process.env.DESIGN_PARTNER !== "1") process.exit(0);

function block(message) {
  console.error(`Design partner mode: ${message}`);
  process.exit(2);
}
process.on("uncaughtException", (e) => block(`the design guard failed (${e.message}), so nothing is allowed. Tell Mohannad.`));

const path = require("path");
let raw = "";
process.stdin.on("data", (c) => (raw += c));
process.stdin.on("end", () => {
  const input = JSON.parse(raw || "{}");
  const tool = input.tool_name || "";
  const toolInput = input.tool_input || {};

  if (tool === "Bash" || tool === "PowerShell") block("shell commands are not allowed. Only edit files in docs/.");

  const target = toolInput.file_path || toolInput.notebook_path;
  if (!target) process.exit(0);

  const root = process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd();
  const docs = path.resolve(root, "docs");
  const abs = path.resolve(root, target);
  const rel = path.relative(docs, abs);
  const insideDocs = rel === "" || (!rel.startsWith("..") && !path.isAbsolute(rel));
  const isAllowedFile = [path.resolve(root, "CLAUDE.md"), path.resolve(root, "workflow", "builder.json")].includes(abs);

  if (!insideDocs && !isAllowedFile) block(`you may only edit files inside docs/ and CLAUDE.md. Blocked: ${target}`);
  process.exit(0);
});
