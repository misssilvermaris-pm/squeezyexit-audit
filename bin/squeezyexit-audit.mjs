#!/usr/bin/env node

/**
 * squeezyexit-audit — Stage 1 Read-Only Lemon Squeezy Migration Audit CLI
 *
 * Scans a codebase for Lemon Squeezy embeds, SDKs, license key APIs, webhooks,
 * environment variables, and database columns ahead of the March 31, 2027 shutdown.
 *
 * Zero external runtime dependencies. Node.js >= 18.
 * MIT License — https://squeezyexit.com
 */

import fs from "node:fs";
import path from "node:path";
import process from "node:process";

const VERSION = "1.0.0";
const SHUTDOWN_DATE_ISO = "2027-03-31";
const SHUTDOWN_UTC_MS = Date.UTC(2027, 2, 31, 23, 59, 59); // March 31, 2027 UTC
const MAX_FILE_SIZE_BYTES = 512 * 1024; // 512 KB

const IGNORED_DIRS = new Set([
  "node_modules",
  ".git",
  ".next",
  "dist",
  "build",
  "vendor",
  ".nuxt",
  ".svelte-kit",
  ".output",
  ".vercel",
  ".turbo",
  "coverage",
  "__pycache__",
  ".venv",
  "venv",
  "target",
]);

const IGNORED_FILES = new Set([
  "package-lock.json",
  "yarn.lock",
  "pnpm-lock.yaml",
  "bun.lockb",
  "bun.lock",
  "composer.lock",
  "Gemfile.lock",
  "Cargo.lock",
  "poetry.lock",
  "uv.lock",
  ".DS_Store",
]);

const BINARY_EXTENSIONS = new Set([
  ".png",
  ".jpg",
  ".jpeg",
  ".gif",
  ".webp",
  ".ico",
  ".bmp",
  ".avif",
  ".pdf",
  ".zip",
  ".tar",
  ".gz",
  ".tgz",
  ".bz2",
  ".7z",
  ".rar",
  ".woff",
  ".woff2",
  ".ttf",
  ".otf",
  ".eot",
  ".mp4",
  ".mov",
  ".avi",
  ".mkv",
  ".webm",
  ".mp3",
  ".wav",
  ".ogg",
  ".flac",
  ".exe",
  ".dll",
  ".so",
  ".dylib",
  ".bin",
  ".wasm",
  ".sqlite",
  ".sqlite3",
  ".db",
  ".pyc",
  ".class",
  ".jar",
  ".dmg",
  ".pkg",
]);

/**
 * 6 Lemon Squeezy footprint categories for Stage 1 Read-Only Migration Audit
 */
const CATEGORIES = [
  {
    id: "client_embeds",
    name: "Client Embeds & Checkout",
    risk: "MEDIUM",
    recommendedAction: "Replace lemon.js overlay & buy links with target MoR checkout",
    patterns: [
      { label: "lemon.js", regex: /\blemon\.js\b/i },
      { label: "createLemonSqueezy", regex: /\bcreateLemonSqueezy\b/ },
      { label: "LemonSqueezy.Url.Open", regex: /\bLemonSqueezy\.Url\.Open\b/ },
      { label: "lemonsqueezy.com/buy", regex: /lemonsqueezy\.com\/buy\b/i },
      { label: "lemonsqueezy.com/checkout", regex: /lemonsqueezy\.com\/checkout\b/i },
    ],
  },
  {
    id: "sdk_packages",
    name: "SDK & Laravel Packages",
    risk: "HIGH",
    recommendedAction: "Wrap billing calls behind an adapter before swapping MoR SDK",
    patterns: [
      { label: "@lemonsqueezy/lemonsqueezy.js", regex: /@lemonsqueezy\/lemonsqueezy\.js/ },
      { label: "lemonsqueezy/laravel", regex: /lemonsqueezy\/laravel/ },
      {
        label: "Billable (Lemon Squeezy)",
        regex: /\bBillable\b/,
        requireFileRegex: /lemonsqueezy|LemonSqueezy/i,
      },
    ],
  },
  {
    id: "license_keys",
    name: "License Key APIs",
    risk: "HIGH (BRICK RISK)",
    recommendedAction: "Deploy dual-run validator before Apr 1, 2027 shutdown",
    patterns: [
      { label: "api.lemonsqueezy.com/v1/licenses", regex: /api\.lemonsqueezy\.com\/v1\/licenses\b/i },
      { label: "/v1/licenses/validate", regex: /\/v1\/licenses\/validate\b/i },
      { label: "/v1/licenses/activate", regex: /\/v1\/licenses\/activate\b/i },
    ],
  },
  {
    id: "webhooks_events",
    name: "Webhooks & Events",
    risk: "HIGH",
    recommendedAction: "Remap events; Polar polar_whs_ uses literal UTF-8 (no base64)",
    patterns: [
      { label: "X-Signature", regex: /\bX-Signature\b/i },
      { label: "subscription_created", regex: /\bsubscription_created\b/ },
      { label: "subscription_updated", regex: /\bsubscription_updated\b/ },
      { label: "subscription_cancelled", regex: /\bsubscription_cancelled\b/ },
      { label: "subscription_expired", regex: /\bsubscription_expired\b/ },
      { label: "order_created", regex: /\border_created\b/ },
      { label: "order_refunded", regex: /\border_refunded\b/ },
    ],
  },
  {
    id: "env_vars",
    name: "Environment Variables",
    risk: "MEDIUM",
    recommendedAction: "Audit .env/CI secrets; keep LS keys read-only during dual-run",
    patterns: [
      { label: "LEMONSQUEEZY_", regex: /\bLEMONSQUEEZY_[A-Z0-9_]*/ },
      { label: "LEMON_SQUEEZY_", regex: /\bLEMON_SQUEEZY_[A-Z0-9_]*/ },
      { label: "LS_WEBHOOK_SECRET", regex: /\bLS_WEBHOOK_SECRET\b/ },
      { label: "NEXT_PUBLIC_LS_", regex: /\bNEXT_PUBLIC_LS_[A-Z0-9_]*/ },
    ],
  },
  {
    id: "db_schema",
    name: "Database & Schema Columns",
    risk: "MEDIUM",
    recommendedAction: "Add provider-agnostic billing_provider + external_id columns",
    patterns: [
      { label: "lemonSqueezyCustomerId", regex: /\blemonSqueezyCustomerId\b/ },
      { label: "lemonSqueezySubscriptionId", regex: /\blemonSqueezySubscriptionId\b/ },
      { label: "lemon_squeezy_id", regex: /\blemon_squeezy_id\b/ },
      { label: "variant_id", regex: /\bvariant_id\b/ },
    ],
  },
];

function parseArgs(argv) {
  let json = false;
  let help = false;
  let version = false;
  let targetArg = null;

  for (const arg of argv) {
    if (arg === "--json") {
      json = true;
    } else if (arg === "-h" || arg === "--help") {
      help = true;
    } else if (arg === "-v" || arg === "--version") {
      version = true;
    } else if (!arg.startsWith("-") && !targetArg) {
      targetArg = arg;
    } else if (arg.startsWith("-")) {
      console.error(`Unknown option: ${arg}`);
      console.error("Run `squeezyexit-audit --help` for usage.");
      process.exit(1);
    }
  }

  return { json, help, version, targetDir: path.resolve(targetArg || process.cwd()) };
}

function printHelp() {
  console.log(`squeezyexit-audit v${VERSION} — Stage 1 Read-Only Lemon Squeezy Migration Audit

Usage:
  npx squeezyexit-audit [directory] [options]

Options:
  --json         Output structured JSON for CI pipelines and AI agents
  -v, --version  Print CLI version
  -h, --help     Show this help message

Examples:
  npx squeezyexit-audit
  npx squeezyexit-audit ./my-saas-app
  npx squeezyexit-audit ./my-saas-app --json
`);
}

function computeDaysRemaining(nowMs = Date.now()) {
  const diffMs = SHUTDOWN_UTC_MS - nowMs;
  return Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
}

function isLikelyBinaryBuffer(buf) {
  const sampleLen = Math.min(buf.length, 8192);
  for (let i = 0; i < sampleLen; i++) {
    if (buf[i] === 0) return true;
  }
  return false;
}

function walkFiles(rootDir) {
  const files = [];
  let skipped = 0;

  function visit(currentDir) {
    let entries;
    try {
      entries = fs.readdirSync(currentDir, { withFileTypes: true });
    } catch {
      skipped++;
      return;
    }

    for (const entry of entries) {
      const fullPath = path.join(currentDir, entry.name);

      if (entry.isSymbolicLink()) {
        skipped++;
        continue;
      }

      if (entry.isDirectory()) {
        if (IGNORED_DIRS.has(entry.name)) {
          skipped++;
          continue;
        }
        visit(fullPath);
        continue;
      }

      if (!entry.isFile()) {
        continue;
      }

      if (IGNORED_FILES.has(entry.name)) {
        skipped++;
        continue;
      }

      const ext = path.extname(entry.name).toLowerCase();
      if (BINARY_EXTENSIONS.has(ext)) {
        skipped++;
        continue;
      }

      let stat;
      try {
        stat = fs.statSync(fullPath);
      } catch {
        skipped++;
        continue;
      }

      if (stat.size === 0 || stat.size > MAX_FILE_SIZE_BYTES) {
        skipped++;
        continue;
      }

      files.push(fullPath);
    }
  }

  visit(rootDir);
  return { files, skipped };
}

function scanCodebase(rootDir) {
  const { files, skipped: walkSkipped } = walkFiles(rootDir);
  let filesScanned = 0;
  let filesSkipped = walkSkipped;

  const categoryResults = CATEGORIES.map((cat) => ({
    id: cat.id,
    name: cat.name,
    risk: cat.risk,
    recommendedAction: cat.recommendedAction,
    matches: 0,
    filesSet: new Set(),
    findings: [],
  }));

  for (const filePath of files) {
    let rawBuf;
    try {
      rawBuf = fs.readFileSync(filePath);
    } catch {
      filesSkipped++;
      continue;
    }

    if (isLikelyBinaryBuffer(rawBuf)) {
      filesSkipped++;
      continue;
    }

    filesScanned++;
    const content = rawBuf.toString("utf8");
    const relPath = path.relative(rootDir, filePath) || path.basename(filePath);
    const lines = content.split(/\r?\n/);

    for (let cIdx = 0; cIdx < CATEGORIES.length; cIdx++) {
      const cat = CATEGORIES[cIdx];
      const result = categoryResults[cIdx];

      for (const pattern of cat.patterns) {
        if (pattern.requireFileRegex && !pattern.requireFileRegex.test(content)) {
          continue;
        }
        if (!pattern.regex.test(content)) {
          continue;
        }

        for (let lineIdx = 0; lineIdx < lines.length; lineIdx++) {
          const line = lines[lineIdx];
          if (pattern.regex.test(line)) {
            result.matches++;
            result.filesSet.add(relPath);
            result.findings.push({
              file: relPath,
              line: lineIdx + 1,
              pattern: pattern.label,
              snippet: line.trim().slice(0, 120),
            });
          }
        }
      }
    }
  }

  const categories = categoryResults.map((r) => ({
    id: r.id,
    name: r.name,
    risk: r.risk,
    matches: r.matches,
    filesAffected: r.filesSet.size,
    recommendedAction: r.recommendedAction,
    findings: r.findings,
  }));

  const totalMatches = categories.reduce((sum, c) => sum + c.matches, 0);
  const licenseKeyMatches = categories.find((c) => c.id === "license_keys")?.matches ?? 0;

  return {
    tool: "squeezyexit-audit",
    version: VERSION,
    stage: "stage-1-read-only",
    readOnly: true,
    scannedDir: rootDir,
    scannedAt: new Date().toISOString(),
    shutdownDate: SHUTDOWN_DATE_ISO,
    daysRemaining: computeDaysRemaining(),
    filesScanned,
    filesSkipped,
    totalMatches,
    licenseKeyAppBrickingRisk: licenseKeyMatches > 0,
    categories,
    criticalPitfalls: [
      "PayPal billing agreements never auto-transfer between Merchants of Record — active re-auth rescue required before March 31, 2027.",
      "Polar.sh polar_whs_ webhook secrets sign using literal UTF-8 bytes — NEVER base64-decode them or webhooks fail with HTTP 401.",
      "Stripe Managed Payments covers 37 countries (~150+ countries excluded) — verify global buyer mix before migrating.",
    ],
    links: {
      calculatorAndScanner: "https://squeezyexit.com/#payready",
      exitKit: "https://squeezyexit.com/#pricing",
      mcp: "https://squeezyexit.com/api/mcp",
    },
  };
}

function padRight(str, width) {
  const s = String(str);
  return s.length >= width ? s : s + " ".repeat(width - s.length);
}

function padLeft(str, width) {
  const s = String(str);
  return s.length >= width ? s : " ".repeat(width - s.length) + s;
}

function renderTable(categories) {
  const headers = ["Category", "Matches", "Risk", "Recommended Action"];
  const rows = categories.map((c) => [
    c.name,
    String(c.matches),
    c.matches > 0 ? c.risk : "NONE",
    c.matches > 0 ? c.recommendedAction : "No footprint detected",
  ]);

  const colWidths = headers.map((h, i) =>
    Math.max(h.length, ...rows.map((row) => row[i].length))
  );

  const sep = `+-${colWidths.map((w) => "-".repeat(w)).join("-+-")}-+`;
  const formatRow = (row) =>
    `| ${padRight(row[0], colWidths[0])} | ${padLeft(row[1], colWidths[1])} | ${padRight(row[2], colWidths[2])} | ${padRight(row[3], colWidths[3])} |`;

  return [sep, formatRow(headers), sep, ...rows.map(formatRow), sep].join("\n");
}

function printHumanReport(report) {
  console.log("");
  console.log(`SqueezyExit Stage 1 Read-Only Audit (v${report.version})`);
  console.log(`Target: ${report.scannedDir}`);
  console.log(
    `Files scanned: ${report.filesScanned} (skipped: ${report.filesSkipped}) | Total LS footprints: ${report.totalMatches}`
  );
  console.log(
    `Lemon Squeezy Shutdown Deadline: March 31, 2027 (${report.daysRemaining} days remaining)`
  );
  console.log("");
  console.log(renderTable(report.categories));

  if (report.licenseKeyAppBrickingRisk) {
    console.log("");
    console.log(
      "[HIGH RISK — APRIL 1, 2027 APP-BRICKING WARNING] Lemon Squeezy License Key APIs detected."
    );
    console.log(
      "  Desktop apps, CLIs, and browser extensions calling /v1/licenses/* will fail hard on April 1, 2027."
    );
    console.log(
      "  Ship a dual-run license validator (Polar + signed offline/legacy LS fallback) before shutdown."
    );
  }

  const matchedCategories = report.categories.filter((c) => c.matches > 0);
  if (matchedCategories.length > 0) {
    console.log("");
    console.log("Matched Locations (showing up to 5 per category — run with --json for full list):");
    for (const cat of matchedCategories) {
      console.log(`  ${cat.name} (${cat.matches} matches across ${cat.filesAffected} files):`);
      for (const finding of cat.findings.slice(0, 5)) {
        console.log(`    - ${finding.file}:${finding.line} [${finding.pattern}]`);
      }
      if (cat.findings.length > 5) {
        console.log(`    ... and ${cat.findings.length - 5} more`);
      }
    }
  } else {
    console.log("");
    console.log("No Lemon Squeezy footprints found in the scanned directory.");
  }

  console.log("");
  console.log("3 Critical Migration Pitfalls to Plan For:");
  console.log("  1. PayPal billing agreements never auto-transfer — run an active re-auth rescue flow.");
  console.log("  2. Polar polar_whs_ secrets sign with literal UTF-8 bytes — NEVER base64-decode them.");
  console.log("  3. Stripe Managed Payments supports 37 countries (~150+ countries excluded).");
  console.log("");
  console.log("Next Steps & Resources:");
  console.log(
    "  - Free 5-MoR Calculator & 5-Sec Approval Scanner: https://squeezyexit.com/#payready"
  );
  console.log(
    "  - Complete Zero-Churn Exit Kit (PayPal 5-Email Rescue Kit, Legal Templates, Zero-DB 3-Payment Code & Full IDE Skills): https://squeezyexit.com/#pricing"
  );
  console.log("");
}

function main() {
  const { json, help, version, targetDir } = parseArgs(process.argv.slice(2));

  if (help) {
    printHelp();
    process.exit(0);
  }

  if (version) {
    console.log(VERSION);
    process.exit(0);
  }

  if (!fs.existsSync(targetDir) || !fs.statSync(targetDir).isDirectory()) {
    console.error(`Error: target directory does not exist or is not a directory: ${targetDir}`);
    process.exit(1);
  }

  const report = scanCodebase(targetDir);

  if (json) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    printHumanReport(report);
  }
}

main();
