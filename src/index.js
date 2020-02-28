'use strict';

/**
 * @module envgen
 * @description Generate .env files from templates with random secure values.
 * @author idirdev
 */

const fs = require('fs');
const crypto = require('crypto');

/**
 * Supported placeholder pattern descriptors.
 * __SECRET_N__  → N-byte hex string (N defaults to 32)
 * __UUID__      → RFC-4122 v4 UUID
 * __RANDOM__    → 16-byte hex string
 */

/**
 * Parse a .env.template file and return an array of variable descriptors.
 *
 * @param {string} filePath - Absolute or relative path to the template file.
 * @returns {{ key: string, defaultValue: string|null, raw: string }[]}
 */
function parseTemplate(filePath) {
  const content = fs.readFileSync(filePath, 'utf8');
  const lines = content.split(/\r?\n/);
  const vars = [];

  for (const line of lines) {
    const trimmed = line.trim();

    // Skip blank lines and comments
    if (!trimmed || trimmed.startsWith('#')) continue;

    // Strip optional "export " prefix
    const stripped = trimmed.replace(/^export\s+/, '');

    const eqIdx = stripped.indexOf('=');
    if (eqIdx === -1) continue;

    const key = stripped.slice(0, eqIdx).trim();
    const rawValue = stripped.slice(eqIdx + 1).trim();

    // Remove surrounding quotes (single or double)
    const defaultValue = rawValue.replace(/^(['"])(.*?)\1$/, '$2') || null;

    vars.push({ key, defaultValue, raw: rawValue });
  }

  return vars;
}

/**
 * Generate a cryptographically random hex secret.
 *
 * @param {number} [length=32] - Number of bytes (output will be 2× hex chars).
 * @returns {string}
 */
function generateSecret(length) {
  const bytes = typeof length === 'number' && length > 0 ? length : 32;
  return crypto.randomBytes(bytes).toString('hex');
}

/**
 * Generate a RFC-4122 v4 UUID.
 *
 * @returns {string}
 */
function generateUUID() {
  return crypto.randomUUID();
}

/**
 * Replace template placeholders in a value string.
 *
 * Supported patterns:
 *   __SECRET_N__  (N is byte length, e.g. __SECRET_64__)
 *   __UUID__
 *   __RANDOM__    (16-byte hex)
 *
 * @param {string} value - Raw template value.
 * @returns {string}
 */
function resolvePlaceholder(value) {
  // __SECRET_N__
  value = value.replace(/__SECRET_(\d+)__/g, (_, n) => generateSecret(parseInt(n, 10)));
  // __SECRET__ (no length specified → default 32)
  value = value.replace(/__SECRET__/g, () => generateSecret(32));
  // __UUID__
  value = value.replace(/__UUID__/g, () => generateUUID());
  // __RANDOM__
  value = value.replace(/__RANDOM__/g, () => generateSecret(16));
  return value;
}

/**
 * Generate environment variable key-value pairs from a template file.
 *
 * @param {string} templatePath - Path to the .env.template file.
 * @param {{ overrides?: Record<string,string>, force?: boolean }} [opts={}]
 * @returns {Record<string, string>}
 */
function generateEnv(templatePath, opts) {
  const options = opts || {};
  const overrides = options.overrides || {};
  const vars = parseTemplate(templatePath);
  const result = {};

  for (const { key, defaultValue, raw } of vars) {
    if (Object.prototype.hasOwnProperty.call(overrides, key)) {
      result[key] = String(overrides[key]);
    } else if (raw && (raw.includes('__SECRET') || raw.includes('__UUID__') || raw.includes('__RANDOM__'))) {
      result[key] = resolvePlaceholder(raw);
    } else {
      result[key] = defaultValue !== null ? defaultValue : '';
    }
  }

  return result;
}

/**
 * Format key-value pairs as a .env file string.
 *
 * @param {Record<string, string>} vars
 * @returns {string}
 */
function formatAsEnv(vars) {
  return Object.entries(vars)
    .map(([k, v]) => {
      // Quote value if it contains spaces or special chars
      const needsQuote = /[\s"'\\#]/.test(v);
      return needsQuote ? `${k}="${v.replace(/"/g, '\\"')}"` : `${k}=${v}`;
    })
    .join('\n') + '\n';
}

/**
 * Format key-value pairs as a JSON string.
 *
 * @param {Record<string, string>} vars
 * @returns {string}
 */
function formatAsJson(vars) {
  return JSON.stringify(vars, null, 2);
}

/**
 * Write environment variables to a file in .env format.
 *
 * @param {Record<string, string>} vars
 * @param {string} outputPath
 */
function writeEnv(vars, outputPath) {
  fs.writeFileSync(outputPath, formatAsEnv(vars), 'utf8');
}

/**
 * List all variable keys defined in a template file.
 *
 * @param {string} templatePath
 * @returns {string[]}
 */
function listVars(templatePath) {
  return parseTemplate(templatePath).map((v) => v.key);
}

module.exports = {
  parseTemplate,
  generateSecret,
  generateUUID,
  generateEnv,
  writeEnv,
  formatAsEnv,
  formatAsJson,
  listVars,
};
