#!/bin/bash
# Bilder zeichnen, Plugin prüfen und als Datei zum Herunterladen ablegen. Nach jeder Änderung in streamdeck/ aufrufen (Version in manifest.json erhöhen).
set -e; cd "$(dirname "$0")/.."; T=$(mktemp -d)
node streamdeck/bauen.mjs
npm i --ignore-scripts --silent --prefix "$T" @elgato/cli@1.10.8
"$T/node_modules/.bin/streamdeck" pack --no-update-check --force --no-file-list -o "$T" streamdeck/com.flexisticker.livestudio.sdPlugin
mkdir -p app/public/streamdeck; mv "$T"/com.flexisticker.livestudio.streamDeckPlugin app/public/streamdeck/Live-Studio.streamDeckPlugin; rm -rf "$T"
