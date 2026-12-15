import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const SKIP_DIRS = new Set(['node_modules', 'dist', 'coverage', 'playwright-report', 'test-results', '.git']);
const JS_EXT = new Set(['.js', '.jsx', '.mjs', '.cjs', '.css']);
const HASH_EXT = new Set(['.yml', '.yaml', '.conf', '.sh']);
const HASH_NAMES = new Set(['.env.example', '.gitignore', '.dockerignore']);
const MAX_COMMENT_LENGTH = 120;

function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(entry.name)) {
      continue;
    }
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...walk(full));
    } else {
      out.push(full);
    }
  }
  return out;
}

function isRegexStart(source, index) {
  let j = index - 1;
  while (j >= 0 && /\s/.test(source[j])) {
    j -= 1;
  }
  return j < 0 || '(,=:[!&|?{};'.includes(source[j]);
}

function skipRegex(source, index) {
  let i = index + 1;
  let inClass = false;
  while (i < source.length && source[i] !== '\n') {
    const ch = source[i];
    if (ch === '\\') {
      i += 2;
      continue;
    }
    if (ch === '[') {
      inClass = true;
    } else if (ch === ']') {
      inClass = false;
    } else if (ch === '/' && !inClass) {
      return i + 1;
    }
    i += 1;
  }
  return i;
}

function extractJsComments(source) {
  const comments = [];
  let i = 0;
  let line = 1;
  let quote = null;

  while (i < source.length) {
    const ch = source[i];
    const next = source[i + 1];

    if (ch === '\n') {
      line += 1;
    }

    if (quote) {
      if (ch === '\\') {
        i += 2;
        continue;
      }
      if (ch === quote) {
        quote = null;
      }
      i += 1;
      continue;
    }

    if (ch === '"' || ch === "'" || ch === '`') {
      quote = ch;
      i += 1;
      continue;
    }

    if (ch === '/' && next !== '/' && next !== '*' && isRegexStart(source, i)) {
      i = skipRegex(source, i);
      continue;
    }

    if (ch === '/' && next === '/') {
      const end = source.indexOf('\n', i);
      const stop = end === -1 ? source.length : end;
      comments.push({ line, text: source.slice(i + 2, stop) });
      i = stop;
      continue;
    }

    if (ch === '/' && next === '*') {
      const end = source.indexOf('*/', i + 2);
      const stop = end === -1 ? source.length : end;
      const body = source.slice(i + 2, stop);
      comments.push({ line, text: body });
      line += (body.match(/\n/g) || []).length;
      i = stop + 2;
      continue;
    }

    i += 1;
  }

  return comments;
}

function extractHashComments(source) {
  const comments = [];
  source.split(/\r?\n/).forEach((raw, idx) => {
    const match = raw.match(/(^|\s)#(.*)$/);
    if (match) {
      comments.push({ line: idx + 1, text: match[2] });
    }
  });
  return comments;
}

function extractHtmlComments(source) {
  const comments = [];
  const regex = /<!--([\s\S]*?)-->/g;
  let m;
  while ((m = regex.exec(source)) !== null) {
    const line = source.slice(0, m.index).split('\n').length;
    comments.push({ line, text: m[1] });
  }
  return comments;
}

const violations = [];
let fileCount = 0;
let commentCount = 0;

for (const file of walk(ROOT)) {
  const ext = path.extname(file);
  const base = path.basename(file);
  const isDockerfile = base === 'Dockerfile' || base.endsWith('.Dockerfile');
  let comments = null;
  const source = () => fs.readFileSync(file, 'utf8');

  if (JS_EXT.has(ext)) {
    comments = extractJsComments(source());
  } else if (HASH_EXT.has(ext) || HASH_NAMES.has(base) || isDockerfile) {
    comments = extractHashComments(source());
  } else if (ext === '.html') {
    comments = extractHtmlComments(source());
  }

  if (!comments) {
    continue;
  }

  fileCount += 1;
  commentCount += comments.length;
  const rel = path.relative(ROOT, file);

  for (const c of comments) {
    if (/[-=]/.test(c.text)) {
      violations.push(`${rel}:${c.line} contains "-" or "=" in comment: ${c.text.trim()}`);
    }
    if (c.text.trim().length > MAX_COMMENT_LENGTH) {
      violations.push(`${rel}:${c.line} comment longer than ${MAX_COMMENT_LENGTH} characters`);
    }
  }
}

if (violations.length > 0) {
  console.error(`FAIL comment rules (${violations.length} violations)`);
  for (const v of violations) {
    console.error(`  ${v}`);
  }
  process.exit(1);
}

console.log(`PASS comment rules (${fileCount} files scanned, ${commentCount} comments, 0 violations)`);
