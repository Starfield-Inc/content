---
title: "Gemini CLI and Claude Code: one small task, run in both"
slug: gemini-cli-and-claude-code-one-task-side-by-side
description: Install Gemini CLI and Claude Code, give both the same small coding task, and compare what each one changed, how it ran, and where it got stuck.
---

# Gemini CLI and Claude Code: one small task, run in both

A hackathon team often needs to pick a terminal coding agent in an afternoon. Reading feature lists does not show how a tool behaves on your own code. This tutorial installs both tools, gives each one the same small task, and compares the results.

The task is small on purpose. You add one command-line option to a short Node.js script and write a test for it. Both tools finish it, so the differences are in how they run, what they change, and what they leave out.

You need:

- macOS, Linux, or WSL. I ran everything on macOS with Node.js 20.20.2 and npm 10.8.2. The Gemini README does not state a Node.js version.
- A Gemini API key from Google AI Studio.
- A Claude account (Pro, Max, Team, Enterprise, or a Console account).

## Step 1: Install the two tools

Gemini CLI is an npm package. The README lists three install routes. This tutorial uses the npm route, pinned to one version, inside the project folder:

```bash
npm install --save-exact @google/gemini-cli@0.72.0
npx gemini --version
```

Claude Code uses a native installer. The Claude Code quickstart lists this command for macOS, Linux, and WSL:

```bash
curl -fsSL https://claude.ai/install.sh | bash
claude --version
```

Homebrew also works (`brew install --cask claude-code`). The native installer updates itself in the background. Homebrew does not, so you run `brew upgrade claude-code` yourself.

Both tools print a version number. Write yours down. The versions in this tutorial are:

| Tool | Version used |
| --- | --- |
| Gemini CLI | 0.72.0 (pinned in `package.json`) |
| Claude Code | 2.1.334 |
| Node.js | 20.20.2 |

## Step 2: Set up the starting project

Create a folder with two files. `ideas.json` holds five ideas and their votes:

```json
[
  { "idea": "Hackathon scoreboard", "votes": 14 },
  { "idea": "Pair-match bot", "votes": 31 },
  { "idea": "Demo recorder", "votes": 9 },
  { "idea": "Bug bounty tracker", "votes": 22 },
  { "idea": "Lunch picker", "votes": 3 }
]
```

`top-ideas.js` prints every idea, highest votes first:

```js
// Prints every idea, highest votes first.
const fs = require("node:fs");

function sortedIdeas(path) {
  const ideas = JSON.parse(fs.readFileSync(path, "utf8"));
  return ideas.slice().sort((a, b) => b.votes - a.votes);
}

function main(argv) {
  const path = argv[0] || "ideas.json";
  for (const { idea, votes } of sortedIdeas(path)) {
    console.log(`${votes}\t${idea}`);
  }
}

module.exports = { sortedIdeas };

if (require.main === module) {
  main(process.argv.slice(2));
}
```

Run it once to see the starting output:

```bash
node top-ideas.js ideas.json
```

```text
31	Pair-match bot
22	Bug bounty tracker
14	Hackathon scoreboard
9	Demo recorder
3	Lunch picker
```

## Step 3: Write the task

Save the task text in a file called `TASK.txt`. Both tools read the same text:

```text
Add a --top N option to top-ideas.js. When N is given, print only the N ideas with the most votes, highest first. Without --top, keep the current output. Keep the ideas.json path as the first argument. Add a test file named top-ideas.test.js that uses node:test and covers the default output and --top 2. Run the test with: node --test
```

Make two copies of the starting folder, one for each tool. Each run then starts from the same files and does not see the other run's changes.

```bash
mkdir -p runs/gemini runs/claude
cp ideas.json top-ideas.js TASK.txt runs/gemini/
cp ideas.json top-ideas.js TASK.txt runs/claude/
```

## Step 4: Run the task in Gemini CLI

Gemini CLI can use a Gemini API key from Google AI Studio. Put the key in an environment variable. Do not paste it into a file you share. The tutorial's `.env.example` leaves the value empty.

```bash
export GEMINI_API_KEY="your-key-here"
cd runs/gemini
../../node_modules/.bin/gemini -p "$(cat TASK.txt)" --approval-mode yolo --skip-trust -o text
```

Three flags matter here:

- `-p` runs one prompt and exits. Without it, Gemini opens an interactive session.
- `--approval-mode yolo` lets every tool call run without asking. For a headless run, that is the only way the agent can run `node --test` by itself.
- `--skip-trust` is needed in a headless run. Gemini CLI asks you to trust each folder before it runs. Without this flag, a headless run stops at once with exit code 55 and this message:

  ```text
  Gemini CLI is not running in a trusted directory. To proceed, either use `--skip-trust`, set the `GEMINI_CLI_TRUST_WORKSPACE=true` environment variable, or trust this directory in interactive mode.
  ```

On my first attempt I had not added `--skip-trust`, so the run stopped with that message. The second attempt got past it.

### What happened on my runs

The model choice caused most of the trouble on the day I ran this:

- The default model returned HTTP 503 ("experiencing high demand") on every retry. The run took about 276 seconds and then failed.
- `-m gemini-2.5-pro` failed at once with a 404. The error said the model is no longer available to new users and named `gemini-3.8-flash` as the replacement.
- `-m gemini-3.8-flash` also returned 503 on every retry.
- `gemini --list-models` listed `gemini-3.5-flash-lite`. With that model the run finished in 94 seconds, exit code 0.

Check the model list with `gemini --list-models` before you pick a model for a demo. Model names and availability change often.

When the run finished, the tests passed:

```text
# tests 5
# pass 5
# fail 0
```

## Step 5: Run the task in Claude Code

Start Claude Code once in the folder and log in. The quickstart says Claude Code prompts for login on first use, and `/login` switches accounts later. I had already logged in on this machine, so I did not run the login flow again.

```bash
cd runs/claude
claude -p "$(cat TASK.txt)" --permission-mode acceptEdits --allowedTools "Read" "Edit" "Write" "Bash(node *)" --output-format text
```

Here `-p` (print mode) runs one prompt and exits, like `-p` in Gemini. `--permission-mode acceptEdits` approves file edits. The `--allowedTools` list approves reads, edits, writes, and any `node` command. I did not test what happens when a command falls outside that list.

The run took about 20 seconds and exited with code 0. Claude Code's own summary said both tests passed. I checked that with `node --test`:

```text
# tests 2
# pass 2
# fail 0
```

## Step 6: Compare what each tool changed

Both tools made the same core change: a `--top` option that prints the top N ideas. The code differs in how each handles bad input.

**Gemini CLI** accepts `--top N` and `--top=N`. It also added a `parseArgs` function and exported it. Its tests check `sortedIdeas`, `parseArgs`, and the CLI. The number parsing uses `parseInt`, which accepts a leading number and ignores the rest.

**Claude Code** reads `--top` from anywhere in the arguments. It rejects a missing, negative, or non-integer value with an error and exit code 1. Its two tests run the script as a child process and check the output, so they test behavior, not internal functions.

I ran the same bad input through both versions:

```text
== claude: --top abc
--top requires a non-negative integer
exit=1
== claude: --top 2abc
--top requires a non-negative integer
exit=1
== gemini: --top abc
31	Pair-match bot
22	Bug bounty tracker
14	Hackathon scoreboard
9	Demo recorder
3	Lunch picker
exit=0
== gemini: --top 2abc
31	Pair-match bot
22	Bug bounty tracker
exit=0
```

The Gemini version treats `--top abc` as "no limit" and prints every idea with exit code 0. The Claude Code version stops with an error. The Gemini version also accepts `2abc` as `2`. Neither of these cases is in the task, so neither tool was told to handle them. The difference is how each one decided.

Here is how the runs compare:

| Question | Gemini CLI 0.72.0 | Claude Code 2.1.334 |
| --- | --- | --- |
| Install | `npm install --save-exact` in the project | Native installer (`curl` script) |
| Login for this run | Gemini API key from the environment | Existing claude.ai login |
| Headless flag | `-p` | `-p` |
| Approval for a headless run | `--approval-mode yolo` (approves every tool) | `--permission-mode acceptEdits` plus a short `--allowedTools` list |
| Folder trust prompt | Yes, needs `--skip-trust` headless | No prompt in this run |
| Wall time on my runs | 94 seconds (one run, after two 503 failures) | 20 seconds (one run) |
| Tests after the change | 5 pass | 2 pass |
| Bad `--top` input | Prints everything, exit 0 | Error message, exit 1 |

The timings come from one successful run each. They are not a benchmark. The Gemini run used a different model from the failed attempts above, and those failures are not in its timing. Do not read these numbers as a speed ranking.

The permission setups also differ. Gemini's `yolo` mode approves every tool call. Claude Code's run approved edits and `node` commands only. If you want the same level of permission in both tools, give each one the same narrow set. I used the settings each tool needs for this task.

## What this means for a hackathon team

For this task, both tools did the job. Here are the things that mattered on the day:

- **Keys and login.** Gemini CLI needed a key in the environment. Claude Code used an account login that already existed. Plan who holds which key before the event, and keep keys out of the repo.
- **Headless runs need flags.** Both tools have a print mode, but each one has its own permission and trust settings. Test the exact command before you put it in a script or a demo.
- **Model availability moves.** The Gemini model I first used returned 503 errors for a long time, and one model was retired between tries. Check `--list-models` the day you run.
- **Check which Gemini plan you are on.** The Gemini CLI README says the repo targets organizations with Gemini Code Assist. It also says free individual access and Google AI Pro and Ultra moved to the Antigravity CLI (`agy`). I used an API key from AI Studio, the route the README lists for Gemini CLI. Confirm the route you plan to use before the event.
- **Look at the code.** Both versions passed their tests. One accepted bad input and printed everything. Passing tests did not catch that. Read the diff before you merge.

## What I did not run

- **Gemini sign-in with Google.** This needs a browser login. I used the API key path only.
- **Vertex AI.** Not set up. I did not run it.
- **Claude Code install.** Claude Code was already installed on the test machine (version 2.1.334), so I checked the version and did not run the install command again.
- **Claude Code login flow.** The login already existed on the machine. I did not run `/login`.
- **Interactive sessions.** Both runs used headless mode. Interactive use is a separate test.

## Next steps

- Run the same `TASK.txt` on a real task from your own project, and compare the diffs.
- Read the Gemini and Claude Code docs for permission modes before you run either one unattended.
- Add a test for bad input to the task, then see which tool handles it without being asked.
