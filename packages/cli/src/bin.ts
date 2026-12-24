#!/usr/bin/env node
import { run } from './cli.ts';

process.exitCode = run(process.argv.slice(2), {
  log: (text) => process.stdout.write(`${text}\n`),
  warn: (text) => process.stderr.write(`${text}\n`),
});
