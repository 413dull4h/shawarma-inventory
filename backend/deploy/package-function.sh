#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
rm -rf build function.zip
mkdir -p build
cp -R src package.json build/
cd build
npm install --omit=dev
zip -qr ../function.zip .
echo "Created backend/function.zip"
