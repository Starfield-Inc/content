#!/bin/sh
# Read-only checks for Gmail, Drive, and Calendar through gwscli.
# Only read commands run. Nothing is sent, moved, labeled, or deleted.
set -eu

GWSCLI="${GWSCLI_BIN:-./bin/gwscli}"

echo "== Gmail: one unread thread (IDs only)"
"$GWSCLI" gmail search_threads --query "is:unread" --pageSize 1 --view THREAD_VIEW_IDS_ONLY

echo "== Drive: one file, no content snippets"
"$GWSCLI" drive search_files --query "trashed = false" --pageSize 1 --excludeContentSnippets

echo "== Calendar: up to five events from now (default window is seven days)"
"$GWSCLI" calendar list_events --pageSize 5
