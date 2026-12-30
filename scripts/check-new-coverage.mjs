#!/usr/bin/env node
/**
 * Local SonarCloud "Coverage on New Code >= 80%" gate.
 * Compares changed lines (working tree + commits ahead of base ref) against
 * frontend/coverage/lcov.info and backend/target/site/jacoco/jacoco.xml.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const GIT_BIN = ['/usr/bin/git', '/usr/local/bin/git'].find((p) => fs.existsSync(p)) ?? 'git';
const MIN_COVERAGE = Number(process.env.SONAR_MIN_NEW_COVERAGE ?? 80);
const BASE_REF = process.env.SONAR_BASE_REF || detectBaseRef();

function detectBaseRef() {
  const candidates = ['origin/main', 'main', 'HEAD~1'];
  for (const ref of candidates) {
    try {
      const sha = execFileSync(GIT_BIN, ['rev-parse', '--verify', ref], {
        stdio: ['ignore', 'pipe', 'ignore'],
      })
        .toString()
        .trim();
      const head = execFileSync(GIT_BIN, ['rev-parse', 'HEAD'], {
        stdio: ['ignore', 'pipe', 'ignore'],
      })
        .toString()
        .trim();
      if (sha && sha !== head) return ref;
    } catch {
      // try next candidate
    }
  }
  return 'HEAD~1';
}

function getChangedLines(diffTarget) {
  let diff = '';
  try {
    diff = execFileSync(GIT_BIN, ['diff', '--unified=0', diffTarget], {
      maxBuffer: 20 * 1024 * 1024,
      stdio: ['ignore', 'pipe', 'ignore'],
    }).toString();
  } catch {
    return new Map();
  }

  const fileLines = new Map();
  let currentFile = null;
  for (const line of diff.split('\n')) {
    if (line.startsWith('+++ b/')) {
      currentFile = line.slice(6).trim();
      if (!fileLines.has(currentFile)) fileLines.set(currentFile, new Set());
    } else if (line.startsWith('@@ ') && currentFile) {
      const match = /\+(\d+)(?:,(\d+))?/.exec(line);
      if (!match) continue;
      const start = Number(match[1]);
      const count = match[2] === undefined ? 1 : Number(match[2]);
      const set = fileLines.get(currentFile);
      for (let i = 0; i < count; i++) {
        set.add(start + i);
      }
    }
  }
  return fileLines;
}

function mergeChangedLines(maps) {
  const merged = new Map();
  for (const m of maps) {
    for (const [file, lines] of m.entries()) {
      if (!merged.has(file)) merged.set(file, new Set());
      const target = merged.get(file);
      for (const ln of lines) target.add(ln);
    }
  }
  return merged;
}

function parseLcov(lcovPath) {
  const coverage = new Map();
  if (!fs.existsSync(lcovPath)) return coverage;
  const content = fs.readFileSync(lcovPath, 'utf8');
  let currentFile = null;
  for (const raw of content.split('\n')) {
    const line = raw.trim();
    if (line.startsWith('SF:')) {
      const rel = line.slice(3).replaceAll('\\', '/');
      currentFile = rel.startsWith('frontend/') ? rel : `frontend/${rel}`;
      if (!coverage.has(currentFile)) coverage.set(currentFile, new Map());
    } else if (line.startsWith('DA:') && currentFile) {
      const [lnStr, hitsStr] = line.slice(3).split(',');
      coverage.get(currentFile).set(Number(lnStr), Number(hitsStr) > 0);
    }
  }
  return coverage;
}

function parseJacoco(jacocoPath) {
  const coverage = new Map();
  if (!fs.existsSync(jacocoPath)) return coverage;
  const xml = fs.readFileSync(jacocoPath, 'utf8');
  const pkgRegex = /<package\s+name="([^"]+)">([\s\S]*?)<\/package>/g;
  for (const pkgMatch of xml.matchAll(pkgRegex)) {
    const pkgPath = pkgMatch[1];
    const pkgBody = pkgMatch[2];
    const sfRegex = /<sourcefile\s+name="([^"]+)">([\s\S]*?)<\/sourcefile>/g;
    for (const sfMatch of pkgBody.matchAll(sfRegex)) {
      const fileName = sfMatch[1];
      const sfBody = sfMatch[2];
      const relPath = `backend/src/main/java/${pkgPath}/${fileName}`;
      const lineMap = new Map();
      const lineRegex = /<line\s+nr="(\d+)"\s+mi="(\d+)"\s+ci="(\d+)"/g;
      for (const lMatch of sfBody.matchAll(lineRegex)) {
        lineMap.set(Number(lMatch[1]), Number(lMatch[3]) > 0);
      }
      coverage.set(relPath, lineMap);
    }
  }
  return coverage;
}

function isCoverableSource(filePath) {
  if (filePath.startsWith('frontend/src/')) {
    return (
      /\.(ts|tsx)$/.test(filePath) &&
      !filePath.includes('.test.') &&
      !filePath.startsWith('frontend/src/test/') &&
      filePath !== 'frontend/src/main.tsx' &&
      filePath !== 'frontend/src/vite-env.d.ts'
    );
  }
  if (filePath.startsWith('backend/src/main/java/')) {
    return filePath.endsWith('.java');
  }
  return false;
}

const repoRoot = process.cwd();
const lcovMap = parseLcov(path.join(repoRoot, 'frontend/coverage/lcov.info'));
const jacocoMap = parseJacoco(path.join(repoRoot, 'backend/target/site/jacoco/jacoco.xml'));

const diffMaps = [getChangedLines(`${BASE_REF}...HEAD`), getChangedLines('HEAD')];
const changedFiles = mergeChangedLines(diffMaps);

let totalNewLines = 0;
let coveredNewLines = 0;
const report = [];

for (const [file, lines] of [...changedFiles.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
  if (!isCoverableSource(file)) continue;
  const covMap = file.startsWith('frontend/') ? lcovMap.get(file) : jacocoMap.get(file);
  if (!covMap) continue;

  let fileTotal = 0;
  let fileCovered = 0;
  const uncovered = [];

  for (const ln of [...lines].sort((a, b) => a - b)) {
    if (!covMap.has(ln)) continue;
    fileTotal++;
    if (covMap.get(ln)) {
      fileCovered++;
    } else {
      uncovered.push(ln);
    }
  }

  if (fileTotal > 0) {
    totalNewLines += fileTotal;
    coveredNewLines += fileCovered;
    const pct = ((fileCovered / fileTotal) * 100).toFixed(1);
    report.push({ file, fileCovered, fileTotal, pct, uncovered });
  }
}

console.log(`\n[sonar-local] New-Code Coverage Report (base: ${BASE_REF}, required: >= ${MIN_COVERAGE}%)`);
if (totalNewLines === 0) {
  console.log('[sonar-local] No coverable changed lines found.');
  process.exit(0);
}

for (const row of report) {
  const status = row.uncovered.length === 0 ? 'PASS' : 'WARN';
  const extra = row.uncovered.length > 0 ? ` | uncovered lines: ${row.uncovered.slice(0, 15).join(', ')}${row.uncovered.length > 15 ? '...' : ''}` : '';
  console.log(`  [${status}] ${row.file}: ${row.pct}% (${row.fileCovered}/${row.fileTotal})${extra}`);
}

const overallPct = (coveredNewLines / totalNewLines) * 100;
console.log(`\n[sonar-local] Total New-Code Coverage: ${overallPct.toFixed(1)}% (${coveredNewLines}/${totalNewLines})`);

if (overallPct < MIN_COVERAGE) {
  console.error(`[sonar-local] FAILED: New-Code Coverage ${overallPct.toFixed(1)}% is below SonarCloud threshold ${MIN_COVERAGE}%.`);
  process.exit(1);
}
console.log(`[sonar-local] PASSED: New-Code Coverage meets >= ${MIN_COVERAGE}% gate.`);
