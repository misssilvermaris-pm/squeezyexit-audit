---
name: lemon-squeezy-migration-audit
description: Read-only Stage 1 codebase audit and migration checklist for apps leaving Lemon Squeezy before the March 31, 2027 shutdown (Next.js, Laravel, desktop/extensions, Polar/Paddle/Creem/Dodo, polar_whs_ UTF-8 webhook warning).
---

# Lemon Squeezy Migration Audit (Stage 1 — Read-Only)

Use this skill whenever a developer asks to audit, plan, or prepare a codebase for migrating off **Lemon Squeezy** before the **March 31, 2027** shutdown.

This is a **Stage 1 read-only diagnostic skill**. Do not modify production billing code, database schemas, or live webhook secrets during the audit pass — first produce a complete footprint inventory and risk checklist.

## Step 1: Run the Zero-Dependency Audit CLI

Run the read-only scanner from the repository root:

```bash
npx squeezyexit-audit --json
```

For human-readable terminal output:

```bash
npx squeezyexit-audit
```

### Fallback: Manual Grep Across All 6 Footprint Categories

If `npx` is unavailable in the environment, grep the repository (excluding `node_modules`, `.git`, `.next`, `dist`, `build`, `vendor`, and lockfiles) for all 6 categories:

1. **Client Embeds & Checkout Links**
   - `lemon.js`, `createLemonSqueezy`, `LemonSqueezy.Url.Open`, `lemonsqueezy.com/buy`, `lemonsqueezy.com/checkout`
2. **SDK & Laravel Packages**
   - `@lemonsqueezy/lemonsqueezy.js`, `lemonsqueezy/laravel`, `Billable` (in files importing Lemon Squeezy)
3. **License Key APIs — HIGH RISK (April 1, 2027 App-Bricking Risk)**
   - `api.lemonsqueezy.com/v1/licenses`, `/v1/licenses/validate`, `/v1/licenses/activate`
4. **Webhooks & Events**
   - `X-Signature`, `subscription_created`, `subscription_updated`, `subscription_cancelled`, `subscription_expired`, `order_created`, `order_refunded`
5. **Environment Variables**
   - `LEMONSQUEEZY_`, `LEMON_SQUEEZY_`, `LS_WEBHOOK_SECRET`, `NEXT_PUBLIC_LS_`
6. **Database & Schema Columns**
   - `lemonSqueezyCustomerId`, `lemonSqueezySubscriptionId`, `lemon_squeezy_id`, `variant_id`

## Step 2: Check the 3 Critical Production Pitfalls

Always flag these three production traps in your audit summary whenever relevant:

1. **PayPal Billing Agreements Never Auto-Transfer**
   - Even when Stripe card tokens migrate via a payment method transfer, PayPal recurring billing agreements remain locked to Lemon Squeezy's merchant account.
   - Without a proactive customer re-authorization rescue sequence before March 31, 2027, 100% of PayPal subscribers silently churn.
2. **Polar.sh `polar_whs_` Webhook Secret Bug (HTTP 401 Trap)**
   - Polar uses Standard Webhooks (`webhook-id`, `webhook-timestamp`, `webhook-signature`) over `${webhookId}.${webhookTimestamp}.${rawBody}`, but signs HMAC-SHA256 with the **literal UTF-8 bytes** of the `polar_whs_...` secret.
   - **NEVER strip `polar_whs_` or base64-decode the secret** (a common mistake when following generic Standard Webhooks / Svix tutorials). Doing so guarantees `401 Invalid Signature` on every live webhook.
3. **Stripe Managed Payments 37-Country Ceiling**
   - Stripe Managed Payments only supports **37 countries**, excluding ~150+ countries worldwide.
   - Before choosing a destination, compare buyer geography and fee structure across **Polar** (Pro breakeven ~$1,379/mo), **Creem** (`0%` international fee), **Dodo Payments** (`+1.5%` international / `+0.5%` subscription), **Paddle**, and **Stripe Managed Payments**.

## Step 3: Framework-Specific Audit Notes

- **Next.js (App Router / Pages):** Verify raw body reading (`await request.text()` — never `request.json()` before HMAC verification) on webhook routes, check `NEXT_PUBLIC_LS_*` client bundles, and verify edge vs. Node.js runtime compatibility for `node:crypto`.
- **Laravel (`lemonsqueezy/laravel`):** Audit models using `LemonSqueezy\Laravel\Billable`, Cashier-style routes/listeners, `config/lemon-squeezy.php`, and migrations referencing `lemon_squeezy_id` or `variant_id`.
- **Desktop / Electron / CLI / Chrome Extensions:** If **any** `/v1/licenses/*` calls exist, prioritize shipping a **dual-run license validator** (Polar primary + signed offline HMAC / exported legacy Lemon Squeezy key fallback) so lifetime buyers are not bricked on April 1, 2027.

## Step 4: Deliver the Stage 1 Audit Report

Summarize for the user:
- Total matches and affected files per category (table format).
- Whether **License Key App-Bricking Risk** is triggered.
- Recommended migration order (1. Schema dual-provider columns -> 2. Dual-run webhook & license endpoints -> 3. Checkout swap -> 4. PayPal rescue campaign -> 5. Decommission LS).

## Helpful Live Tools & MCP Endpoint

- **5-MoR Fee & Breakeven Calculator:** https://squeezyexit.com/#calculator
- **5-Sec Approval & Eligibility Scanner:** https://squeezyexit.com/#payready
- **SqueezyExit MCP Server:** `https://squeezyexit.com/api/mcp`
