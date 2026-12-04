#!/usr/bin/env node

const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const SOURCE_EXTENSIONS = new Set(['.js', '.jsx', '.ts', '.tsx', '.mjs', '.cjs', '.prisma', '.sql', '.e2e', '.sh']);
const GENERATED_SEGMENTS = new Set([
  '.git',
  'node_modules',
  'dist',
  'build',
  'coverage',
  'graphify-out',
  'output',
  'generated',
]);
const GENERATED_PREFIXES = ['apps/backend/public/uploads/', 'apps/backend/prisma/generated/'];
const SIZE_LIMITS = [300, 350, 500, 800, 1000];

function isSourcePath(file) {
  return SOURCE_EXTENSIONS.has(path.posix.extname(file).toLowerCase());
}

function isGeneratedPath(file) {
  return (
    file.split('/').some((segment) => GENERATED_SEGMENTS.has(segment)) ||
    GENERATED_PREFIXES.some((prefix) => file.startsWith(prefix))
  );
}

function classifyFile(file) {
  const normalized = file.replaceAll('\\', '/');
  if (/(^|\/)(test|tests|__tests__)(\/|$)|\.(test|spec)\.[^.]+$/i.test(normalized)) {
    return 'tests';
  }
  if (/^apps\/backend\/prisma\/migrations\//.test(normalized)) return 'migrations';
  if (normalized.endsWith('.prisma')) return 'schemas';
  if (/^apps\/frontend\/src\//.test(normalized)) return 'frontend';
  if (/^apps\/backend\/src\//.test(normalized)) return 'backend';
  if (/^infrastructure\//.test(normalized)) return 'infrastructure';
  if (/^tools\//.test(normalized) || /\/scripts\//.test(normalized)) {
    return 'tooling';
  }
  if (normalized.endsWith('.sql')) return 'sql-support';
  return 'other';
}

function lineCount(content) {
  let count = 0;
  for (const byte of content) if (byte === 10) count += 1;
  return count;
}

function runGit(args, options = {}) {
  try {
    return execFileSync('git', args, { cwd: ROOT, maxBuffer: 64 * 1024 * 1024, ...options });
  } catch (error) {
    // Some managed sandboxes report EPERM after Git has exited successfully,
    // while still returning the complete stdout and exit status.
    if (error.code === 'EPERM' && error.status === 0 && error.output?.[1] !== undefined) {
      return error.output[1];
    }
    throw error;
  }
}

function pathsFromGit(args) {
  return runGit(args, { encoding: 'utf8' })
    .split('\0')
    .filter(Boolean)
    .filter(isSourcePath);
}

function summarize(files) {
  const categories = new Map();
  const sizedFiles = [];
  let totalLines = 0;

  for (const file of files) {
    const category = classifyFile(file.path);
    const lines = lineCount(file.content);
    const current = categories.get(category) || { files: 0, lines: 0 };
    current.files += 1;
    current.lines += lines;
    categories.set(category, current);
    totalLines += lines;
    sizedFiles.push({ path: file.path, lines, category });
  }

  sizedFiles.sort((a, b) => b.lines - a.lines || a.path.localeCompare(b.path));
  const thresholds = Object.fromEntries(
    SIZE_LIMITS.map((limit) => [limit, sizedFiles.filter((file) => file.lines > limit).length])
  );

  return {
    files: files.length,
    lines: totalLines,
    categories: Object.fromEntries([...categories.entries()].sort(([a], [b]) => a.localeCompare(b))),
    thresholds,
    largest: sizedFiles.slice(0, 30),
  };
}

function currentFiles() {
  const listed = pathsFromGit(['ls-files', '--cached', '--others', '--exclude-standard', '-z']);
  const included = [];
  const excluded = [];

  for (const file of listed) {
    const fullPath = path.join(ROOT, file);
    if (!fs.existsSync(fullPath) || !fs.statSync(fullPath).isFile()) continue;
    if (isGeneratedPath(file)) {
      excluded.push(file);
      continue;
    }
    included.push({ path: file, content: fs.readFileSync(fullPath) });
  }

  return { summary: summarize(included), excludedGeneratedTrackedOrVisible: excluded.sort() };
}

function baselineFiles(ref = 'HEAD') {
  const archive = runGit(['archive', '--format=tar', ref], { maxBuffer: 256 * 1024 * 1024 });
  let offset = 0;
  const files = [];

  while (offset + 512 <= archive.length) {
    const header = archive.subarray(offset, offset + 512);
    if (header.every((byte) => byte === 0)) break;

    const name = header.toString('utf8', 0, 100).split('\0', 1)[0];
    const prefix = header.toString('utf8', 345, 500).split('\0', 1)[0];
    const file = prefix ? `${prefix}/${name}` : name;
    const sizeText = header.toString('ascii', 124, 136).split('\0', 1)[0].trim();
    const size = sizeText ? Number.parseInt(sizeText, 8) : 0;
    const type = header[156];
    const contentStart = offset + 512;

    if ((type === 0 || type === 48) && isSourcePath(file) && !isGeneratedPath(file)) {
      files.push({ path: file, content: archive.subarray(contentStart, contentStart + size) });
    }

    offset = contentStart + Math.ceil(size / 512) * 512;
  }

  return summarize(files);
}

function buildReport() {
  const current = currentFiles();
  const baseline = baselineFiles();
  return {
    method: {
      files: 'git ls-files --cached --others --exclude-standard; tracked plus non-ignored untracked files present in the worktree',
      extensions: [...SOURCE_EXTENSIONS].sort(),
      lines: 'newline byte count, equivalent to wc -l',
      generatedExcluded: [
        '.git',
        'node_modules',
        'dist',
        'build',
        'coverage',
        'graphify-out',
        'output',
        'generated',
        ...GENERATED_PREFIXES,
      ],
      ignoredFiles: 'Files omitted by Git ignore rules are not enumerated or counted.',
      baseline: 'HEAD, counted with the same extensions, categories and generated-file exclusions.',
    },
    baseline,
    current: current.summary,
    delta: {
      files: current.summary.files - baseline.files,
      lines: current.summary.lines - baseline.lines,
    },
    generatedExcludedVisible: current.excludedGeneratedTrackedOrVisible,
  };
}

function formatReport(report) {
  const rows = Object.entries(report.current.categories)
    .map(([category, value]) => `| ${category} | ${value.files} | ${value.lines} |`)
    .join('\n');
  const largest = report.current.largest
    .map((file) => `| ${file.lines} | ${file.category} | \`${file.path}\` |`)
    .join('\n');
  const thresholds = SIZE_LIMITS.map((limit) => `>${limit}: ${report.current.thresholds[limit]}`).join('  ·  ');

  return [
    'AAUD structural audit',
    `Method: ${report.method.files}`,
    `Extensions: ${report.method.extensions.join(', ')}`,
    `Baseline HEAD: ${report.baseline.files} files, ${report.baseline.lines} lines`,
    `Current worktree: ${report.current.files} files, ${report.current.lines} lines`,
    `Delta: ${report.delta.files >= 0 ? '+' : ''}${report.delta.files} files, ${report.delta.lines >= 0 ? '+' : ''}${report.delta.lines} lines`,
    '',
    '| Category | Files | Lines |',
    '| --- | ---: | ---: |',
    rows,
    '',
    `Files above size limits: ${thresholds}`,
    '',
    '| Lines | Category | File |',
    '| ---: | --- | --- |',
    largest,
    '',
    `Generated candidates excluded from Git-visible source list: ${report.generatedExcludedVisible.length}`,
    `Ignored directories/files are excluded before enumeration: ${report.method.generatedExcluded.join(', ')}`,
    report.method.ignoredFiles,
  ].join('\n');
}

if (require.main === module) {
  const report = buildReport();
  process.stdout.write(
    process.argv.includes('--json')
      ? `${JSON.stringify(report, null, 2)}\n`
      : `${formatReport(report)}\n`
  );
}

module.exports = { buildReport, classifyFile, formatReport, isGeneratedPath, isSourcePath, lineCount, summarize };
