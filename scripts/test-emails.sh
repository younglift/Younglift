#!/usr/bin/env bash
# Email templates: every value from data is escaped, links can't run code, subjects have no line breaks.
# Run: bash scripts/test-emails.sh
set -e
out=$(mktemp -d)
npx tsc lib/email/layout.ts lib/email/templates.ts --outDir "$out" --module commonjs --target es2020 --skipLibCheck
node scripts/test-emails.cjs "$out"
rm -rf "$out"
