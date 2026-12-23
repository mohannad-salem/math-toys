#!/usr/bin/env node
// SessionStart hook. In a new project nobody has chosen who builds the tickets yet, so this tells
// the first session on Mohannad's PC to ask him. Once workflow/builder.json exists it stops asking,
// and in a Neon project it says where the steps are. It prints nothing in the cloud (threads and
// the reviewer) or in a worktree. An error here never stops a session.
try {
  const fs = require("fs");
  const path = require("path");
  const root = process.env.CLAUDE_PROJECT_DIR || process.cwd();
  const gitPath = path.join(root, ".git");
  const worktree = fs.existsSync(gitPath) && fs.statSync(gitPath).isFile();
  if (process.env.CLAUDE_CODE_REMOTE !== "true" && !worktree) {
    const file = path.join(root, "workflow", "builder.json");
    let text = "";
    if (!fs.existsSync(file)) {
      text = [
        "Nobody has chosen yet who builds this project's tickets. Your first reply is only this question, with the question tool if you have it. Ask Mohannad nothing else yet, and wait for his answer:",
        '"Who builds this project?" with two options: "Claude threads (Recommended)": they run in the cloud, also with the laptop closed, and use Claude usage. "Neon": Gemini 4 Neon runs on this PC while it is on, uses the Google AI Pro plan, and Claude checks its work.',
        'After he answers, write workflow/builder.json yourself: {"builder": "threads", "chosen": "<YYYY-MM-DD>: <his words>"}, or "neon" instead of "threads". It is committed with the next docs. Then carry on with what he asked. If he does not want to choose now, or nobody is there to answer, carry on and write nothing.',
      ].join("\n");
    } else if (JSON.parse(fs.readFileSync(file, "utf8")).builder === "neon") {
      text = "Neon builds this project's tickets. When Mohannad asks in his own words to plan, build, continue, fix or switch builder, read .claude/skills/dispatch-neon/SKILL.md and do it yourself. Never ask him to type a command for it.";
    }
    if (text) console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: "SessionStart", additionalContext: text } }));
  }
} catch (error) {
  console.error(`who-builds hook: ${error.message}`);
}
