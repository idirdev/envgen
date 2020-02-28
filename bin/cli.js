#!/usr/bin/env node
'use strict';

/**
 * @file bin/cli.js
 * @description CLI for envgen — generate .env files from templates.
 * @author idirdev
 */

const path = require('path');
const fs = require('fs');
const { generateEnv, writeEnv, formatAsJson, listVars } = require('../src/index.js');

const args = process.argv.slice(2);

function getFlag(flag) {
  const idx = args.indexOf(flag);
  return idx !== -1 ? args[idx + 1] : null;
}

function hasFlag(flag) {
  return args.includes(flag);
}

function printUsage() {
  console.log('Usage: envgen --template <path> --output <path> [--json] [--force] [--list]');
  console.log('');
  console.log('Options:');
  console.log('  --template  Path to .env.template file (required)');
  console.log('  --output    Path to write the generated .env file (required unless --list)');
  console.log('  --json      Output as JSON instead of .env format');
  console.log('  --force     Overwrite output file if it exists');
  console.log('  --list      List variable keys in the template and exit');
}

const templatePath = getFlag('--template');
const outputPath = getFlag('--output');
const jsonMode = hasFlag('--json');
const force = hasFlag('--force');
const listMode = hasFlag('--list');

if (!templatePath) {
  console.error('Error: --template is required.');
  printUsage();
  process.exit(1);
}

if (!fs.existsSync(templatePath)) {
  console.error(`Error: template file not found: ${templatePath}`);
  process.exit(1);
}

if (listMode) {
  const keys = listVars(templatePath);
  keys.forEach((k) => console.log(k));
  process.exit(0);
}

if (!outputPath) {
  console.error('Error: --output is required.');
  printUsage();
  process.exit(1);
}

if (fs.existsSync(outputPath) && !force) {
  console.error(`Error: output file already exists: ${outputPath}. Use --force to overwrite.`);
  process.exit(1);
}

const vars = generateEnv(templatePath);

if (jsonMode) {
  console.log(formatAsJson(vars));
} else {
  writeEnv(vars, outputPath);
  console.log(`Generated: ${outputPath} (${Object.keys(vars).length} variables)`);
}
