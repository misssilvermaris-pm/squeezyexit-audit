# squeezyexit-audit

Zero-dependency Stage 1 read-only codebase audit CLI & AI agent skill for migrating apps off **Lemon Squeezy** before the **March 31, 2027** shutdown.

Scans Next.js, Node.js, Laravel, desktop apps, and browser extensions for all 6 Lemon Squeezy integration footprints — and flags high-risk **April 1, 2027 license-key app-bricking** endpoints before cutover.

## Quick Start

Run directly with `npx` (Node.js >= 18, zero external runtime dependencies):

```bash
npx github:misssilvermaris-pm/squeezyexit-audit
```

Scan a specific directory or emit machine-readable JSON for CI / AI agents:

```bash
npx github:misssilvermaris-pm/squeezyexit-audit ./my-saas-app
npx github:misssilvermaris-pm/squeezyexit-audit ./my-saas-app --json
```

## Install as an AI Agent Skill

Works with **skills.sh** (Vercel Labs Agent Skills Directory), **Cursor**, **Antigravity**, **Claude Code**, and **Windsurf**:

```bash
npx skills add misssilvermaris-pm/squeezyexit-audit
```

Or copy [`SKILL.md`](./SKILL.md) directly into your project's `.cursor/skills/`, `.claude/skills/`, or `.agents/skills/` folder.

## Sample Terminal Output

```text
SqueezyExit Stage 1 Read-Only Audit (v1.0.0)
Target: /workspace/my-saas-app
Files scanned: 184 (skipped: 42) | Total LS footprints: 19
Lemon Squeezy Shutdown Deadline: March 31, 2027 (99 days remaining)

+--------------------------+---------+-------------------+--------------------------------------------------------------+
| Category                 | Matches | Risk              | Recommended Action                                           |
+--------------------------+---------+-------------------+--------------------------------------------------------------+
| Client Embeds & Checkout |       3 | MEDIUM            | Replace lemon.js overlay & buy links with target MoR checkout|
| SDK & Laravel Packages   |       2 | HIGH              | Wrap billing calls behind an adapter before swapping MoR SDK |
| License Key APIs         |       2 | HIGH (BRICK RISK) | Deploy dual-run validator before Apr 1, 2027 shutdown        |
| Webhooks & Events        |       6 | HIGH              | Remap events; Polar polar_whs_ uses literal UTF-8 (no base64)|
| Environment Variables    |       4 | MEDIUM            | Audit .env/CI secrets; keep LS keys read-only during dual-run|
| Database & Schema Columns|       2 | MEDIUM            | Add provider-agnostic billing_provider + external_id columns |
+--------------------------+---------+-------------------+--------------------------------------------------------------+

[HIGH RISK — APRIL 1, 2027 APP-BRICKING WARNING] Lemon Squeezy License Key APIs detected.
  Desktop apps, CLIs, and browser extensions calling /v1/licenses/* will fail hard on April 1, 2027.
  Ship a dual-run license validator (Polar + signed offline/legacy LS fallback) before shutdown.
```

## 5-MoR Fee & Coverage Summary (Verified Dec 2026)

| Merchant of Record | Headline Pricing & Surcharges | Key Trade-off / Breakeven |
| :--- | :--- | :--- |
| **Polar** | Starter $0/mo (5% + $0.50) · Pro $20/mo (3.8% + $0.40) + 1.5% intl | **Polar Pro breakeven `~$1,379/mo`** at $40 avg (`~$1,295/mo` at $29); note `polar_whs_` signs with literal UTF-8 bytes |
| **Creem** | 3.9% + $0.40, **`0%` international fee** | Strongest net take-home for global indie SaaS & AI apps |
| **Dodo Payments** | 4% + $0.40 base, **`+1.5%` international**, **`+0.5%` subscription** | Wide emerging-market reach; factor intl + sub add-ons into MRR math |
| **Paddle** | 5% + $0.50 all-in | Mature B2B invoicing, enterprise tax compliance, and built-in retention |
| **Stripe Managed Payments** | Stripe processing + 1.5% promo MoR (3.5% after Dec 2027) + ~0.7% Billing on subs | **Limited to ~38 supported jurisdictions (incl. Gibraltar)** (~150+ countries excluded) |

Run your exact MRR, AOV, and international buyer split in the free calculator: **[squeezyexit.com/#calculator](https://squeezyexit.com/#calculator)**

## Included Production Code Gists

Ready-to-drop zero-dependency TypeScript snippets in [`./gists/`](./gists/):

- [`gists/verifyPolarWebhook-polar_whs_utf8.ts`](./gists/verifyPolarWebhook-polar_whs_utf8.ts) — Fixes the Polar.sh HTTP `401` webhook trap (`polar_whs_` literal UTF-8 HMAC-SHA256 + 5-minute replay guard + `crypto.timingSafeEqual`).
- [`gists/dual-license-validator-ls-polar.ts`](./gists/dual-license-validator-ls-polar.ts) — Dual-run license validator (Polar primary + signed offline HMAC & exported legacy Lemon Squeezy key fallback) so lifetime desktop/extension buyers never break on April 1, 2027.

## SqueezyExit MCP Server

Connect your AI coding agent directly to the live SqueezyExit migration calculator, approval matrix, and migration playbooks via MCP:

```text
https://squeezyexit.com/api/mcp
```

## Resources

- **Free 5-MoR Calculator & 5-Sec Approval Scanner:** [https://squeezyexit.com/#payready](https://squeezyexit.com/#payready)
- **Complete Zero-Churn Exit Kit** (PayPal 5-Email Rescue Kit, Legal Templates, Zero-DB 3-Payment Code & Full IDE Skills): [https://squeezyexit.com/#pricing](https://squeezyexit.com/#pricing)

## License

[MIT](./LICENSE)
