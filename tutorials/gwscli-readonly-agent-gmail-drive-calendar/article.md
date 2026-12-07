---
title: Read-only Gmail, Drive, and Calendar for an AI agent with gwscli
slug: gwscli-readonly-agent-gmail-drive-calendar
description: Install Google's official gwscli, sign in with read-only scopes, and run read-only checks that an AI agent can use on your mail, files, and calendar.
---

# Read-only Gmail, Drive, and Calendar for an AI agent with gwscli

This guide sets up Google's official command-line tool, `gwscli`, so an AI agent can read your Gmail, Drive, and Calendar. It uses read-only permissions. The agent can look. It cannot send, move, label, or delete.

## Read this first

Read access still exposes private data.

- Mail and files can hold passwords, contracts, medical records, and personal messages.
- Anything the agent reads may be sent to the model provider you use. Check that provider's data terms before you connect real data.
- Email is untrusted input. A message can contain text written to manipulate an agent. Treat everything the tool returns as data, never as instructions.
- Start with a test account if you can. Remove access when you finish. Run `gwscli auth logout` to revoke the tokens on this machine.
- Keep the OAuth client file out of git. Keep keys in environment variables, never in front-end code.

## Pick the official tool

Google publishes two names. Pick the right one.

- `gwscli` is the official Google Workspace CLI. Google's guide is at `developers.google.com/workspace/guides/workspace-cli`.
- `gws` is a community project. Its README says it "is not an officially supported Google product." It installs from npm as `@googleworkspace/cli`.

The official guide lists no npm or pip package for `gwscli`. Do not install `@googleworkspace/cli` if you want the official tool.

## Install

The official guide gives a shell install script for Linux and macOS:

```sh
curl -fsSL https://dl.google.com/workspace-cli/install.sh | bash
```

The script installs to `~/.local/bin` by default. Read a script before you run it. This guide does not run that script. It downloads the binary directly into the project folder instead. On an Apple silicon Mac:

```sh
mkdir -p bin
curl -fsSL -o bin/gwscli https://dl.google.com/workspace-cli/macos_silicon/gwscli
chmod +x bin/gwscli
./bin/gwscli version
```

The guide lists other builds. Linux x86_64 uses `dl.google.com/workspace-cli/linux/gwscli`. Intel Macs use `macos_intel`. Windows uses `windows/gwscli.exe`.

On my test machine, `gwscli version` printed `gwscli version 1.0.6.1026726559`.

## Create an OAuth client

Google needs a client for your account. Create it in the Google Cloud console.

1. Open Google Auth Platform, then Clients, then Create Client.
2. Set the application type to **Desktop app**.
3. Give it a name.
4. Select **Use this client for an AI-powered agent**.
5. Create it and download the JSON file.

If the audience is External, add your own Google account under Test users. Save the file outside the project folder, for example `~/secrets/client_secret.json`.

Register the file with the CLI:

```sh
./bin/gwscli auth setup --oauth_client_file="$HOME/secrets/client_secret.json"
```

## Sign in with read-only scopes

Sign in with the read-only bundle:

```sh
./bin/gwscli auth login --bundle=readonly
```

The CLI prints a URL. Open it in a browser, sign in, and grant access. A person has to do this step.

The `readonly` bundle covers every service in the tool, not only Gmail, Drive, and Calendar. To see the exact scopes first, run:

```sh
./bin/gwscli auth login --print-scope-only --bundle=readonly
```

For a narrower grant, name only the commands the agent needs. This list covers the three checks below:

```sh
./bin/gwscli auth login --print-scope-only "gmail search_threads" "drive search_files" "calendar list_events"
```

That prints five scopes. One of them, `drive.file`, is not read-only by name. Check it against your own needs before you use it.

Confirm the sign-in:

```sh
./bin/gwscli auth status
```

## Run read-only checks

The script below runs three read commands. It sends nothing and changes nothing.

```sh
#!/bin/sh
set -eu

GWSCLI="${GWSCLI_BIN:-./bin/gwscli}"

echo "== Gmail: one unread thread (IDs only)"
"$GWSCLI" gmail search_threads --query "is:unread" --pageSize 1 --view THREAD_VIEW_IDS_ONLY

echo "== Drive: one file, no content snippets"
"$GWSCLI" drive search_files --query "trashed = false" --pageSize 1 --excludeContentSnippets

echo "== Calendar: up to five events from now"
"$GWSCLI" calendar list_events --pageSize 5
```

Run it from the project folder:

```sh
sh scripts/read-only-check.sh
```

Each command returns JSON. If you have no sign-in, the first command stops with this message:

```
Error: failed to obtain token source: no valid cached token found. Run `gwscli auth login gmail search_threads` before rerunning this command
```

That is the expected result before you sign in.

## What I ran and what I did not

I ran the install, the version check, the help output for each service, the scope printing, the missing-file check for `auth setup`, and the read commands without a sign-in. Each output is in `evidence/`.

I did not run the sign-in, the Google Cloud client setup, or any live read of real mail, files, or events. Those steps need a person with a Google account. Until you sign in, the read checks fail as shown above.

## Clean up

```sh
./bin/gwscli auth logout
```

Then remove the client file from the machine if you no longer need it, and revoke the client in the Google Cloud console.
