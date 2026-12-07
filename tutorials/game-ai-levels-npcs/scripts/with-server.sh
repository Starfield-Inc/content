#!/bin/sh
# Serve the built game on port 5143, run the given command, then stop the server.
mkdir -p .cache
./node_modules/.bin/vite preview --port 5143 --strictPort > .cache/preview.log 2>&1 &
SERVER=$!
trap 'kill $SERVER 2>/dev/null' EXIT
until nc -z 127.0.0.1 5143 2>/dev/null; do sleep 0.2; done
"$@"
