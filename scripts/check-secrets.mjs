#!/usr/bin/env node
import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const scanAll = args.includes("--all");

const IGNORED_PATH_PARTS = [
  "node_modules/",
  "target/",
  "dist/",
  "coverage/",
  ".git/",
  ".mvn/",
  "package-lock.json",
  ".env.example",
  "scripts/check-secrets.mjs",
];

const BINARY_EXTENSIONS = new Set([
  ".png",
  ".jpg",
  ".jpeg",
  ".webp",
  ".gif",
  ".ico",
  ".pdf",
  ".jar",
  ".woff",
  ".woff2",
  ".ttf",
  ".zip",
]);

const SECRET_PATTERNS = [
  { name: "Private Key Header", regex: /-----BEGIN (RSA |EC |DSA |OPENSSH )?PRIVATE KEY-----/ },
  { name: "AWS Access Key", regex: /\bAKIA[0-9A-Z]{16}\b/ },
  { name: "GitHub Token", regex: /\b(ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9_]{36,}\b/ },
  { name: "OpenAI / Anthropic Key", regex: /\bsk-(proj-|ant-)?[A-Za-z0-9_-]{24,}\b/ },
  { name: "Google API Key", regex: /\bAIza[0-9A-Za-z\-_]{35}\b/ },
  { name: "Slack Token", regex: /\bxox[baprs]-[0-9A-Za-z-]{10,}\b/ },
];

function getFilesToScan() {
  const cmd = scanAll
    ? "git ls-files"
    : "git diff --cached --name-only --diff-filter=ACM";
  const output = execSync(cmd, { encoding: "utf8" }).trim();
  if (!output) return [];
  return output.split(/\r?\n/).filter(Boolean);
}

function shouldIgnore(filePath) {
  const normalized = filePath.replace(/\\/g, "/");
  if (IGNORED_PATH_PARTS.some((part) => normalized.includes(part))) return true;
  if (BINARY_EXTENSIONS.has(path.extname(normalized).toLowerCase())) return true;
  return false;
}

const files = getFilesToScan().filter((f) => !shouldIgnore(f));
const findings = [];

for (const file of files) {
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) continue;
  const content = fs.readFileSync(file, "utf8");
  const lines = content.split(/\r?\n/);

  lines.forEach((line, idx) => {
    for (const pattern of SECRET_PATTERNS) {
      if (pattern.regex.test(line)) {
        findings.push(`${file}:${idx + 1} [${pattern.name}]`);
      }
    }
  });
}

if (findings.length > 0) {
  console.error("\n[check-secrets] Potential secrets detected! Commit blocked:");
  for (const f of findings) {
    console.error(`  - ${f}`);
  }
  console.error("Remove secrets or move them to .env before committing.\n");
  process.exit(1);
}

console.log(`[check-secrets] Scanned ${files.length} file(s): no secrets found.`);
