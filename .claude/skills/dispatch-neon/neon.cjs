// The fixed steps of /dispatch-neon, so nobody copies rules by hand. Run it from the main clone:
//   node .claude/skills/dispatch-neon/neon.cjs start <issue> [--scaffold] [--allow <path>]...
//   node .claude/skills/dispatch-neon/neon.cjs fix <issue> (--pr <number> | --text <file>) [--allow <path>]...
//   node .claude/skills/dispatch-neon/neon.cjs run <issue>      run Neon on the prompt that start or fix wrote
//   node .claude/skills/dispatch-neon/neon.cjs check <issue>    check Neon's commits before Claude pushes
//   node .claude/skills/dispatch-neon/neon.cjs wait <issue> --pr <number>   wait until the pull request needs something
// The project's own details are in workflow/builder.json. Why each rule exists: workflow/neon.md.
const { Buffer } = require("node:buffer");
const { execFileSync, spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const MODEL = "gemini-4-neon-medium";
const NO_PUSH = "no-push://neon-cannot-push";
// Neon never changes these, not even in the scaffold ticket.
const ALWAYS_PROTECTED = ["docs/", ".github/", ".claude/", "workflow/", "CLAUDE.md", "AGENTS.md", ".env*", "design.ps1", "design.sh"];
// Protected once the scaffold has merged, in every project.
const AFTER_SCAFFOLD = [".gitignore", ".gitattributes", ".npmrc"];

const fail = (message) => { console.error(`STOP: ${message}`); process.exit(1); };
const run = (command, args, options = {}) =>
  execFileSync(command, args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 1 << 26, ...options }).trim();
const git = (dir, ...args) => run("git", ["-C", dir, ...args]);
const tryGit = (dir, ...args) => { try { return git(dir, ...args); } catch { return null; } };
const gh = (...args) => JSON.parse(run("gh", args));

// ---- Pure parts (tested by tools/test_neon.cjs in workflow-kit) ----

const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Antigravity permission rules for one run. A command on no allow rule is refused and ends the run. */
function settings(config, worktrees) {
  const arg = "[^;&|`$<>()\\r\\n]"; // no chaining, no substitution
  const name = "([A-Za-z0-9_*=-]|\\.[A-Za-z0-9_*=/\\\\-])(\\.?[A-Za-z0-9_*=/\\\\-])*\\.?";
  const deny = [
    "git(\\.exe)? +-.*", // options before the subcommand (-C, -c, --git-dir) could hide a push
    "git(\\.exe)? (push|config|remote|worktree|checkout|switch|reset|rebase|fetch|pull|clone)\\b.*",
    "git(\\.exe)? .*--(output|no-index|ext-diff|textconv)\\b.*", // these read or write outside the folder, or run programs
  ].map((rule) => `.*\\b${rule}`);
  for (const word of ["gh", "curl", "Invoke-WebRequest", "Invoke-RestMethod", "iwr", "irm", "npx", "docker", ...(config.denyWords || [])]) {
    deny.push(`.*\\b${escape(word)}\\b.*`);
  }
  deny.push(
    ".*\\bnpm(\\.cmd)?( .*)? (exec|x|publish|unpublish|login|logout|adduser|config|set|token|owner|access|profile|whoami|link|pkg)\\b.*",
    ".*\\bpnpm(\\.cmd|\\.exe)?( .*)? (dlx|exec|publish|login|logout|config|env|self-update)\\b.*",
    ".*\\bp?npm(\\.cmd|\\.exe)?( .*)? (-g|--global|--location=global)\\b.*",
    ".*\\.env\\b.*",
  );
  const allow = [
    `git (status|diff|log|show|add|commit|restore|rm|mv)( ${arg}*)?`,
    // Read-only, relative paths only: no .., drive letters, quotes or brackets. Each name in a
    // comma list starts like a first name, so "a.txt,\\b.txt" can't reach the drive's root.
    `(Get-ChildItem|Get-Content|Select-String|Test-Path|ls|dir|cat|type)( ${name}(,${name})*)*`,
  ];
  if (config.tools.length) allow.splice(1, 0, `(${config.tools.map(escape).join("|")})( ${arg}*)?`);
  return {
    trustedWorkspaces: [worktrees],
    permissions: {
      allow: allow.map((rule) => `command(regex:${rule})`),
      deny: [...deny.map((rule) => `command(regex:${rule})`), "mcp(*)"],
    },
  };
}

/** True if a changed file matches a protected entry: "folder/", "name.*" (in any folder) or "folder/name.*". */
function matches(file, entry) {
  if (entry.endsWith("/")) return file.startsWith(entry);
  const pattern = new RegExp(`^${entry.split("*").map(escape).join("[^/]*")}$`);
  return pattern.test(entry.includes("/") ? file : file.split("/").pop());
}

function protectedPaths(config, { scaffold = false, allow = [] } = {}) {
  const list = scaffold ? ALWAYS_PROTECTED : [...ALWAYS_PROTECTED, ...AFTER_SCAFFOLD, ...config.protected];
  return list.filter((entry) => !allow.includes(entry));
}

/** The changed files Neon may not change. --allow lifts a whole entry, or one exact file that an entry covers. */
function protectedChanges(files, config, { scaffold = false, allow = [] } = {}) {
  const blocked = protectedPaths(config, { scaffold, allow });
  return files.filter((file) => !allow.includes(file) && blocked.some((entry) => matches(file, entry)));
}

function rules(config, { scaffold = false, allow = [] } = {}) {
  const cmd = config.tools.filter((tool) => tool.endsWith(".cmd"));
  return [
    "Build only what you are asked to build. Write a test for every acceptance criterion. Run CLAUDE.md's test and lint commands until they pass.",
    ...cmd.map((tool) => `Type ${tool}, never plain ${tool.slice(0, -4)}: this computer's script policy blocks the plain name.`),
    "Commit with git add and git commit, in a few clear commits. Write commit messages in plain words, with no brackets, $, backticks, semicolons, ampersands or pipes: those are refused and end your run. Never add Co-authored-by, \"Generated with\", or any line that names Antigravity, Gemini or an AI as the author.",
    "Run one command at a time. Never chain commands with ;, &&, | or $( ): a chained command is refused and ends your run.",
    "Read files with your read_file tool. To list, search or check files, use only Get-ChildItem, Get-Content, Select-String or Test-Path, with relative paths inside your folder: no .., no drive letters, no quotes, no brackets, no | and no @. To list the top folder, use Get-ChildItem -Name with no path. Any other command that is not in CLAUDE.md is refused and ends your run.",
    "Never read or change a file outside your folder, logs included. When a command fails, its output in the terminal is enough.",
    "Never push, never run gh, never put an option between git and its subcommand, never change git config, never switch or reset branches.",
    `Never change these files: ${protectedPaths(config, { scaffold, allow }).join(", ")}.${config.packageJson && !scaffold && !allow.includes("package.json") ? " Never change the scripts and engines blocks of package.json." : ""} They grade your work.`,
    ...(scaffold ? ["This ticket is the scaffold: create the tool files and scripts that the top of .github/workflows/ci.yml lists."] : []),
    ...(allow.length ? [`For this ticket only, you may change: ${allow.join(", ")}. Change only what the ticket says.`] : []),
    `Never add a library${config.libraries ? ` except: ${config.libraries}` : " that docs/architecture.md does not list"}.`,
    "Never deploy, and never call an outside service or a real paid API: tests use fakes.",
    ...(config.rules || []),
    "If the docs and decisions don't answer a design choice, stop building that part and describe the question with 2 or 3 options.",
    "If something you need is missing (a tool, a file, a command), say exactly what and stop. Do not mock or guess.",
  ];
}

const ending = "Finish with: what you built, the test and lint summary lines, anything the reviewer must look at closely, and any open question.";

function buildPrompt(config, issue, branch, slug, options) {
  return [
    `You are the builder for one GitHub issue in this repository. Your working folder is a git worktree on branch ${branch}, based on milestone/${slug}.`,
    `Read first: CLAUDE.md, docs/architecture.md, docs/data-model.md, docs/decisions.md, docs/design.md, docs/features/ (the file this issue names), and this issue:`,
    `Issue #${issue.number}: ${issue.title}\n\n${issue.body}`,
    `Rules:\n${rules(config, options).map((rule) => `- ${rule}`).join("\n")}`,
    ending,
  ].join("\n\n");
}

function fixPrompt(config, fixes, options) {
  return [
    "Make exactly these fixes, without arguing, then run CLAUDE.md's test and lint commands and commit.",
    `Fixes:\n${fixes}`,
    `Rules:\n${rules(config, options).map((rule) => `- ${rule}`).join("\n")}`,
    ending,
  ].join("\n\n");
}

/** Every changes-requested review of the head commit, oldest first: two reviews of one commit can both hold fixes. */
function reviewFixes(comments, owner, head) {
  return comments.filter((c) => c.author?.login === owner && c.body.startsWith(`Reviewer: changes-requested at ${head.slice(0, 7)}`))
    .map((c) => c.body.trim()).join("\n\n");
}

/** Problems in one commit. `identity` is "Name <email>" from the main clone's git config. */
function commitProblems({ sha, author, committer, message }, identity) {
  const problems = [];
  if (author !== identity) problems.push(`${sha}: the author is ${author}`);
  if (committer !== identity) problems.push(`${sha}: the committer is ${committer}`);
  for (const line of message.split("\n")) {
    if (/^\s*[-_*\s]*(co-authored-by:|generated (with|by)\b|(made|built|written|created) (with|by) (google )?(antigravity|gemini|claude|an? ai)\b)/i.test(line)
      || /^\s*[\w-]+-by:.*(antigravity|gemini|google|claude|\bai\b)/i.test(line)
      || /(claude\.ai|antigravity\.google)\//i.test(line)) {
      problems.push(`${sha}: attribution line "${line.trim()}"`);
    }
  }
  return problems;
}

/** Problems and new libraries between two package.json texts. */
function packageProblems(before, after, scaffold) {
  const a = JSON.parse(before || "{}"), b = JSON.parse(after || "{}");
  const problems = [], added = [];
  for (const block of scaffold ? [] : ["scripts", "engines"]) {
    if (JSON.stringify(a[block] || {}) !== JSON.stringify(b[block] || {})) problems.push(`package.json: the ${block} block changed`);
  }
  for (const block of ["dependencies", "devDependencies", "optionalDependencies", "peerDependencies", "overrides"]) {
    for (const name of Object.keys(b[block] || {})) if (!(a[block] || {})[name]) added.push(`${name} (${block})`);
  }
  return { problems, added };
}

// ---- Steps ----

function project() {
  const root = git(process.cwd(), "rev-parse", "--show-toplevel");
  if (path.resolve(root, git(root, "rev-parse", "--git-dir")) !== path.resolve(root, git(root, "rev-parse", "--git-common-dir"))) {
    fail("run this from the main clone, not from a worktree");
  }
  const file = path.join(root, "workflow", "builder.json");
  const config = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : {};
  if (config.builder !== "neon") fail("Mohannad hasn't chosen Neon for this project (workflow/builder.json)");
  if (!/^\d{4}-\d{2}-\d{2}: .+/.test(config.chosen || "")) fail('workflow/builder.json: "chosen" must hold the date and Mohannad\'s words');
  for (const key of ["tools", "protected"]) if (!Array.isArray(config[key])) fail(`workflow/builder.json: "${key}" must be a list. Complete the file first (workflow/neon.md, "The project file")`);
  const name = path.basename(root);
  return { root, config, name, worktrees: path.join(path.dirname(root), `${name}-worktrees`) };
}

function ticket(p, number) {
  if (!/^\d+$/.test(number || "")) fail("give the issue number");
  const state = path.join(os.tmpdir(), `neon-${p.name}`, number);
  const file = path.join(state, "state.json");
  return { number, wt: path.join(p.worktrees, number), dir: state, file, state: fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : null };
}

function save(t, changes) {
  fs.mkdirSync(t.dir, { recursive: true });
  t.state = { ...t.state, ...changes };
  fs.writeFileSync(t.file, JSON.stringify(t.state, null, 2));
}

function writeInputs(p, t, prompt) {
  if (prompt.length > 30000) fail(`the prompt is ${prompt.length} characters; Windows allows about 32,000 on a command line. Shorten the issue`);
  fs.mkdirSync(path.join(t.dir, "tmp"), { recursive: true });
  fs.writeFileSync(path.join(t.dir, "prompt.txt"), prompt);
  fs.writeFileSync(path.join(t.dir, "settings.json"), JSON.stringify(settings(p.config, p.worktrees), null, 2));
  console.log(`Prompt: ${path.join(t.dir, "prompt.txt")}\nNext, in the background: node .claude/skills/dispatch-neon/neon.cjs run ${t.number}`);
}

function start(p, t, options) {
  const owner = gh("repo", "view", "--json", "owner").owner.login;
  const issue = gh("issue", "view", t.number, "--json", "number,title,body,state,labels,milestone,author");
  const labels = issue.labels.map((label) => label.name);
  if (issue.state !== "OPEN") fail(`issue #${t.number} is closed`);
  if (issue.author.login !== owner) fail(`issue #${t.number} was written by ${issue.author.login}, not ${owner}: its text would go straight to Neon`);
  if (!labels.includes("ready")) fail(`issue #${t.number} is not labelled ready`);
  if (!issue.milestone) fail(`issue #${t.number} has no milestone`);
  if (fs.existsSync(t.wt)) fail(`${t.wt} already exists`);
  begin(p, t, issue, issue.milestone.title, options);
}

function begin(p, t, issue, slug, options) {
  git(p.root, "fetch", "-q", "origin");
  const short = issue.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40).replace(/-$/, "");
  const branch = `feat/${t.number}-${short}`;
  git(p.root, "config", "extensions.worktreeConfig", "true");
  git(p.root, "worktree", "add", "-q", "--no-track", "-b", branch, t.wt, `origin/milestone/${slug}`);
  git(t.wt, "config", "--worktree", "remote.origin.pushurl", NO_PUSH);
  t.state = null;
  save(t, { branch, slug, scaffold: options.scaffold, allow: options.allow, start: git(t.wt, "rev-parse", "HEAD") });
  console.log(`Worktree: ${t.wt}\nBranch: ${branch}`);
  writeInputs(p, t, buildPrompt(p.config, issue, branch, slug, options));
}

function fix(p, t, options) {
  if (!t.state || !fs.existsSync(t.wt)) fail(`no Neon worktree for issue #${t.number}`);
  const allow = [...new Set([...(t.state.allow || []), ...options.allow])];
  let fixes;
  if (options.text) fixes = fs.readFileSync(options.text, "utf8").trim();
  else if (options.pr) {
    const owner = gh("repo", "view", "--json", "owner").owner.login;
    const pr = gh("pr", "view", options.pr, "--json", "body,labels,headRefName,headRefOid,comments");
    if (pr.headRefName !== t.state.branch) fail(`pull request #${options.pr} is on ${pr.headRefName}, not ${t.state.branch}`);
    if (!pr.labels.some((label) => label.name === "changes-requested")) fail(`pull request #${options.pr} is not labelled changes-requested`);
    fixes = reviewFixes(pr.comments, owner, pr.headRefOid);
    if (!fixes) fail(`no reviewer comment asks for changes on the newest commit (${pr.headRefOid.slice(0, 7)})`);
  }
  if (!fixes) fail("give --pr <number> or --text <file>");
  save(t, { allow });
  writeInputs(p, t, fixPrompt(p.config, fixes, { scaffold: t.state.scaffold, allow }));
}

/** The command that ended a run, from Antigravity's own log. */
function refused(conversation) {
  const file = path.join(os.homedir(), ".gemini", "antigravity-cli", "conversations", `${conversation}.db`);
  if (!/^[\w-]+$/.test(conversation || "") || !fs.existsSync(file)) return null;
  const { DatabaseSync } = require("node:sqlite");
  const db = new DatabaseSync(file, { readOnly: true });
  const rows = db.prepare("select error_details as e from steps where error_details is not null order by idx desc").all();
  db.close();
  for (const row of rows) {
    const found = Buffer.from(row.e).toString("utf8").match(/permission check failed for [\s\S]*?: user denied permission to [^:\n]*:\s*([^\n]*)/);
    if (found) return found[1].trim();
  }
  return null;
}

function runNeon(p, t) {
  const prompt = path.join(t.dir, "prompt.txt");
  if (!t.state || !fs.existsSync(prompt)) fail("run start or fix first");
  if (tryGit(t.wt, "remote", "get-url", "--push", "origin") !== NO_PUSH) fail("the worktree can push: set its push address again (see start)");
  const tmp = path.join(t.dir, "tmp");
  const env = {
    ...process.env,
    GH_TOKEN: "neon-has-no-github-access", GITHUB_TOKEN: "neon-has-no-github-access",
    // An empty helper clears the list, so git has no saved GitHub sign-in in this run.
    GIT_CONFIG_COUNT: "1", GIT_CONFIG_KEY_0: "credential.helper", GIT_CONFIG_VALUE_0: "",
    GIT_TERMINAL_PROMPT: "0", GCM_INTERACTIVE: "never", TEMP: tmp, TMP: tmp,
  };
  const result = spawnSync("agy", ["-p", fs.readFileSync(prompt, "utf8"), "--settings", path.join(t.dir, "settings.json"),
    "--model", p.config.model || MODEL, "--mode", "accept-edits", "--no-server", "--print-timeout", "45m", "--output-format", "json"],
  { cwd: t.wt, env, encoding: "utf8", maxBuffer: 1 << 26, stdio: ["ignore", "pipe", "pipe"] });
  if (result.error) fail(`could not start agy: ${result.error.message}`);
  fs.writeFileSync(path.join(t.dir, "run.json"), result.stdout);
  if (/violation of terms of service|service has been disabled in this account/i.test(result.stdout + result.stderr)) {
    fail("Google suspended Antigravity for this account. Start no Neon run in any project. Tell Mohannad: workflow/neon.md, \"Google's rules\"");
  }
  let answer;
  try { answer = JSON.parse(result.stdout); } catch { fail(`agy gave no JSON answer (exit ${result.status}):\n${(result.stderr || result.stdout).slice(-1500)}`); }
  if (answer.denied_actions?.length || !answer.response) {
    fail(`a refused action ended the run. Refused: ${refused(answer.conversation_id) || JSON.stringify(answer.denied_actions || "unknown")}`);
  }
  console.log(`${answer.response}\n\n(${Math.round(answer.duration_seconds || 0)} seconds)\nNext: node .claude/skills/dispatch-neon/neon.cjs check ${t.number}`);
}

function check(p, t) {
  if (!t.state || !fs.existsSync(t.wt)) fail(`no Neon worktree for issue #${t.number}`);
  const { start: from, slug, branch, scaffold, allow = [] } = t.state;
  const problems = [];
  if (git(t.wt, "rev-parse", "--abbrev-ref", "HEAD") !== branch) problems.push(`the worktree is not on ${branch}`);
  const dirty = git(t.wt, "status", "--porcelain");
  if (dirty) problems.push(`uncommitted changes:\n${dirty}`);
  // Only this ticket's commits, not the ones merged in from the milestone branch.
  const own = ["HEAD", `^${from}`, `^origin/milestone/${slug}`];
  const identity = `${git(p.root, "config", "user.name")} <${git(p.root, "config", "user.email")}>`;
  const commits = git(t.wt, "log", "--format=%h%x00%an <%ae>%x00%cn <%ce>%x00%B%x01", ...own).split("\x01").map((c) => c.trim()).filter(Boolean)
    .map((c) => { const [sha, author, committer, message] = c.split("\0"); return { sha, author, committer, message }; });
  if (!commits.length) problems.push("no new commits");
  for (const commit of commits) problems.push(...commitProblems(commit, identity));
  const base = git(t.wt, "merge-base", "HEAD", `origin/milestone/${slug}`);
  // -z: without it git puts quotes around a name with a letter like é, and it matches no protected path.
  const files = git(t.wt, "diff", "--name-only", "-z", "--no-renames", base, "HEAD").split("\0").filter(Boolean);
  for (const file of protectedChanges(files, p.config, { scaffold, allow })) problems.push(`protected path changed: ${file}`);
  const added = [];
  for (const file of files.filter((f) => f.split("/").pop() === "package.json")) {
    const found = packageProblems(tryGit(t.wt, "show", `${base}:${file}`), tryGit(t.wt, "show", `HEAD:${file}`), scaffold || allow.includes("package.json"));
    problems.push(...found.problems);
    added.push(...found.added);
  }
  console.log(`${commits.length} commit(s), ${files.length} file(s):\n${files.map((f) => `  ${f}`).join("\n")}`);
  if (added.length) console.log(`New libraries. Allowed: ${p.config.libraries || "what docs/architecture.md lists"}\n${added.map((a) => `  ${a}`).join("\n")}`);
  if (scaffold) console.log("This is the scaffold: read every tool file and script line by line before you push.");
  if (problems.length) fail(`do not push.\n- ${problems.join("\n- ")}`);
  console.log(`OK. After CLAUDE.md's commands pass: git push -u origin ${branch}`);
}


/** What a pull request needs now, or null while it only needs time. */
function needs(pr, owner, minutes) {
  if (pr.state === "MERGED") return "merged";
  if (pr.state === "CLOSED") return "closed without a merge";
  if (pr.labels.some((label) => label.name === "needs-decision")) return "needs-decision";
  const head = pr.headRefOid.slice(0, 7);
  const verdicts = pr.comments.filter((c) => c.author?.login === owner)
    .map((c) => c.body.match(/^Reviewer: (approved|changes-requested|needs-decision) at ([0-9a-f]{7})/)).filter((m) => m && m[2] === head).map((m) => m[1]);
  if (verdicts.includes("needs-decision")) return "needs-decision";
  if (verdicts.includes("changes-requested")) return "changes-requested";
  if (minutes < 45) return null;
  return verdicts.length ? "approved, but not merged after 45 minutes: read the log of \"Merge reviewed PRs\"" : "no review after 45 minutes: workflow/reviewer-routine.md, \"Gotchas\"";
}

function wait(p, t, options) {
  if (!options.pr) fail("give --pr <number>");
  const owner = gh("repo", "view", "--json", "owner").owner.login;
  for (let minutes = 0; ; minutes++) {
    let answer = null;
    try { answer = needs(gh("pr", "view", options.pr, "--json", "state,labels,headRefOid,comments"), owner, minutes); }
    catch (error) { if (minutes >= 45) throw error; } // a short network problem is fine
    if (answer) return console.log(`Pull request #${options.pr}: ${answer}`);
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 60000);
  }
}

module.exports = { project, ticket, begin, needs, settings, matches, protectedPaths, protectedChanges, reviewFixes, rules, buildPrompt, fixPrompt, commitProblems, packageProblems };

if (require.main === module) {
  const [step, number, ...rest] = process.argv.slice(2);
  const options = { scaffold: false, allow: [], pr: null, text: null };
  while (rest.length) {
    const flag = rest.shift();
    if (flag === "--scaffold") options.scaffold = true;
    else if (flag === "--allow" && rest.length) options.allow.push(rest.shift());
    else if (["--pr", "--text"].includes(flag) && rest.length) options[flag.slice(2)] = rest.shift();
    else fail(`unknown option ${flag}`);
  }
  const steps = { start, fix, run: runNeon, check, wait };
  if (!steps[step]) fail("use start, fix, run, check or wait");
  try {
    const p = project();
    steps[step](p, ticket(p, number), options);
  } catch (error) {
    fail((error.stderr || error.message || String(error)).toString().trim());
  }
}
