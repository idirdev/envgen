'use strict';

/**
 * @file tests/index.test.js
 * @description Tests for envgen.
 * @author idirdev
 */

const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

const {
  parseTemplate,
  generateSecret,
  generateUUID,
  generateEnv,
  writeEnv,
  formatAsEnv,
  formatAsJson,
  listVars,
} = require('../src/index.js');

let tmpDir;
let templatePath;

before(() => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'envgen-test-'));
  templatePath = path.join(tmpDir, '.env.template');
  const content = [
    '# App config',
    'APP_NAME=myapp',
    'APP_PORT=3000',
    'SECRET_KEY=__SECRET_32__',
    'API_KEY=__SECRET_16__',
    'SESSION_ID=__UUID__',
    'RANDOM_TOKEN=__RANDOM__',
    'DB_URL=postgres://localhost/mydb',
  ].join('\n');
  fs.writeFileSync(templatePath, content, 'utf8');
});

after(() => {
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

describe('parseTemplate', () => {
  it('returns correct number of variables', () => {
    const vars = parseTemplate(templatePath);
    assert.equal(vars.length, 7);
  });

  it('extracts keys correctly', () => {
    const vars = parseTemplate(templatePath);
    const keys = vars.map((v) => v.key);
    assert.ok(keys.includes('APP_NAME'));
    assert.ok(keys.includes('SECRET_KEY'));
  });

  it('ignores comment lines', () => {
    const vars = parseTemplate(templatePath);
    assert.ok(!vars.some((v) => v.key.startsWith('#')));
  });
});

describe('generateSecret', () => {
  it('returns hex string of correct length', () => {
    const s = generateSecret(32);
    assert.equal(s.length, 64); // 32 bytes = 64 hex chars
  });

  it('returns different values each call', () => {
    const a = generateSecret(16);
    const b = generateSecret(16);
    assert.notEqual(a, b);
  });

  it('defaults to 32 bytes when no argument', () => {
    const s = generateSecret();
    assert.equal(s.length, 64);
  });
});

describe('generateUUID', () => {
  it('returns a valid UUID v4 format', () => {
    const uuid = generateUUID();
    assert.match(uuid, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
  });

  it('returns unique values', () => {
    const a = generateUUID();
    const b = generateUUID();
    assert.notEqual(a, b);
  });
});

describe('generateEnv', () => {
  it('replaces __SECRET_32__ placeholder', () => {
    const vars = generateEnv(templatePath);
    assert.equal(vars['SECRET_KEY'].length, 64);
  });

  it('replaces __UUID__ placeholder', () => {
    const vars = generateEnv(templatePath);
    assert.match(vars['SESSION_ID'], /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
  });

  it('replaces __RANDOM__ placeholder', () => {
    const vars = generateEnv(templatePath);
    assert.equal(vars['RANDOM_TOKEN'].length, 32); // 16 bytes = 32 hex chars
  });

  it('keeps static values unchanged', () => {
    const vars = generateEnv(templatePath);
    assert.equal(vars['APP_NAME'], 'myapp');
    assert.equal(vars['APP_PORT'], '3000');
  });

  it('respects overrides option', () => {
    const vars = generateEnv(templatePath, { overrides: { APP_NAME: 'overridden' } });
    assert.equal(vars['APP_NAME'], 'overridden');
  });
});

describe('formatAsEnv', () => {
  it('formats key=value pairs correctly', () => {
    const result = formatAsEnv({ FOO: 'bar', BAZ: '123' });
    assert.ok(result.includes('FOO=bar'));
    assert.ok(result.includes('BAZ=123'));
  });
});

describe('formatAsJson', () => {
  it('returns valid JSON string', () => {
    const result = formatAsJson({ FOO: 'bar' });
    const parsed = JSON.parse(result);
    assert.equal(parsed.FOO, 'bar');
  });
});

describe('listVars', () => {
  it('returns array of keys', () => {
    const keys = listVars(templatePath);
    assert.ok(Array.isArray(keys));
    assert.ok(keys.includes('APP_NAME'));
  });
});

describe('writeEnv', () => {
  it('writes .env file to disk', () => {
    const outPath = path.join(tmpDir, 'output.env');
    writeEnv({ KEY: 'value' }, outPath);
    assert.ok(fs.existsSync(outPath));
    const content = fs.readFileSync(outPath, 'utf8');
    assert.ok(content.includes('KEY=value'));
  });
});
