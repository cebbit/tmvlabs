---
slug: marketplace-unit-economics-net-profit-analytics
lang: en
altSlug: yunit-ekonomika-wildberries-chistaya-pribyl
title: "Marketplace Unit Economics: How to Track Real Net Profit per SKU Beyond Revenue"
metaTitle: "Marketplace Unit Economics: Real Net Profit per SKU | TMV Labs"
description: "Why marketplace revenue misleads sellers, what sits between gross sales and real net profit per SKU, and when spreadsheets fall behind API analytics. Lessons from Valyx."
publishedAt: "2026-12-07"
updatedAt: "2026-12-07"
category: "Analytics"
tags: ["Marketplace Analytics", "Unit Economics", "Net Profit", "Valyx", "E-commerce"]
readingTime: 7
ogImage: "assets/shots/en/valyx-real.jpg"
tldr: "Marketplace dashboards report gross sales, not real earnings. True net profit per SKU appears only after subtracting COGS, platform commissions, outbound and return logistics, storage, ad spend, payment fees, and taxes. A spreadsheet works for a small catalog, but drifts out of sync as fees and rates shift; at scale you need live API recalculation, the approach built into Valyx."
keywords: ["marketplace unit economics", "net profit per SKU analytics", "marketplace profit tracking", "e-commerce unit economics", "SKU margin analytics"]
author: "Maxim Tishchenko"
authorRole: "Founder of TMV Labs, Retail & Repair Business Operator"
ctaTitle: "Want to see true net profit per SKU instead of headline revenue?"
ctaText: "Walk us through your current marketplace and bookkeeping setup: in 15 minutes we will show what a spreadsheet can still cover and where an API-driven system pays off."
faq:
  - q: "Why does marketplace revenue not reflect actual earnings?"
    a: "Seller dashboards report gross order value and sales volume, but they do not combine COGS, two-way logistics on returns, warehouse storage, SKU-level ad spend, payment processing fees, and taxes in one view. Real profit is only what stays after every deduction."
  - q: "Which cost lines belong between gross revenue and net profit per SKU?"
    a: "Product COGS, marketplace commission, outbound fulfillment and reverse logistics on returns or refusals, storage fees, advertising spend, payment acquiring fees, taxes, and other operating costs."
  - q: "When do spreadsheets stop working for marketplace unit economics?"
    a: "Once the catalog grows and platform fees, logistics tariffs, ad bids, and return rates change faster than your team can export and reconcile reports by hand. At that point the spreadsheet lags behind actual cash flow."
  - q: "What is Valyx and how does it differ from a static calculator?"
    a: "Valyx (valyx.ru) is a real analytics SaaS built by TMV Labs for marketplace sellers, starting with Wildberries. Instead of one-off manual estimates, it pulls live API data on sales, commissions, logistics, returns, ads, payment fees, and other expenses to calculate true net profit per SKU and channel."
  - q: "How fast can TMV Labs scope or prototype a custom analytics system?"
    a: "The initial review takes 15 minutes, scope and price are fixed upfront, and a working prototype ships from 3 days. Custom CRM and SaaS MVPs start from $2,500 (2-4 weeks), with full client ownership of code, servers, and credentials."
---

A marketplace dashboard can show healthy gross revenue while your bank balance stays stubbornly flat. Nothing is broken in the reporting screen: the sales really happened, yet a long chain of deductions sits between gross order value and net profit, and default seller reports rarely roll that chain up cleanly per SKU.

Running our own retail and service operations taught us the same rule early: top-line turnover hides losing items fast. That is why we built [Valyx](https://valyx.ru), a real analytics SaaS for marketplace sellers (built first for Wildberries and grounded in universal SKU-level e-commerce math). Below is what actually separates gross sales from real profit, where margin leaks most often, and when spreadsheets stop being enough.

## Why Marketplace Revenue Misleads Sellers: Direct Answer

Marketplace revenue measures what buyers ordered or paid at checkout. It does not subtract product cost, combine outbound and reverse shipping on refused orders, allocate campaign ad spend to specific items, or remove payment processing and taxes. A fast-moving SKU can look like a bestseller on the revenue chart while quietly losing money on every unit sold, masked by healthier items in the same account.

You can test this in one evening: pick one high-volume SKU, pull every actual fee and return line for a closed month, and compare the net number against the margin you modeled before launching the listing. Most sellers immediately spot a real gap between expected margin and actual cash left over.

## What Actually Sits Between Gross Revenue and Net Profit per SKU

To stop making inventory decisions off headline sales, every SKU needs one end-to-end equation:

**Net profit = revenue - COGS - marketplace commission - outbound and return logistics - storage - ad spend - payment fees - taxes - other operating costs**

The formula itself is straightforward. The operational headache is that almost every input moves independently:

- **COGS** shifts from batch to batch with supplier prices and exchange rates. An outdated purchase price makes a weak SKU look safe on paper.
- **Marketplace commission** varies by category and fulfillment model and changes whenever the platform updates its tariff schedule.
- **Logistics** depends on item dimensions, warehouse routing, and buy-out rate. Every refusal adds a return leg with zero revenue to offset it.
- **Storage and payment acquiring fees** look tiny per unit, yet steadily erode margin on slower inventory and larger volume.
- **Ad spend** is usually billed at the campaign level, so without per-SKU attribution you cannot tell which listing truly earns back its traffic cost.

If you only recalculate those numbers manually once a month, every restock order and bid change relies on stale math.

### Where Margin Quietly Leaks: Returns, Logistics, and Ad Spend

In day-to-day marketplace operations, hidden losses cluster in three spots:

1. **Returns and reverse logistics.** A customer refuses delivery, the item ships both ways, and both shipping legs come out of the seller's payout. In lower buy-out categories, one completed sale has to absorb the round-trip shipping of several refused parcels.
2. **Blended campaign ads.** Account-level advertising ratios may look acceptable while one strong SKU carries the numbers and two neighboring SKUs burn budget at a loss. Without SKU-level attribution, losing products keep receiving clicks.
3. **Storage fees on slow movers.** Aging stock accrues daily warehouse charges without showing up prominently in standard sales summaries.

The same illusion happens in offline service businesses too: in our breakdown of a [custom CRM for a repair shop](../custom-crm-repair-shop/), we cover why tracking profit per work order matters far more than glancing at the daily cash register total.

## Spreadsheets vs Live API Unit-Economics Analytics

Excel or Google Sheets is still the fastest way to validate a new item before placing your first order. The breakdown starts when manual exports become a recurring bottleneck.

| Factor | Spreadsheet (Excel / Google Sheets) | Live API recalculation (Valyx approach) |
| --- | --- | --- |
| Time to start | Immediate, no integrations | Requires API setup and clean COGS mapping |
| Best fit | Small catalog, pre-launch margin check | Ongoing control across all SKUs and channels |
| Tariff freshness | Drifts after every fee, shipping, or bid change | Recalculates on actual marketplace report data |
| Returns and reverse logistics | Reconciled by hand, easy to miss partial fees | Pulled automatically from API feeds |
| Per-SKU ad allocation | Tedious, often reduced to a rough store average | Attributed across campaigns and specific SKUs |
| Team effort | Scales up with every new listing and batch | Stays flat regardless of catalog size |
| Error risk | Broken formulas, stale COGS, copy-paste mistakes | Minimal manual entry, one consistent calculation model |

We saw the exact same pattern in retail pricing workflows: in our case study on [supplier price sheet sync automation](../supplier-price-sheet-sync-automation/), manual checks failed simply because supplier prices changed faster than people could update listings across channels.

## How Valyx Tracks True Net Profit per SKU and Channel

[Valyx](https://valyx.ru) is a real analytics system built by TMV Labs for marketplace sellers. We designed it around one practical goal: open a single dashboard and know immediately which products earn real cash and which ones lose money after fees.

The workflow relies on four layers:

1. **Direct API ingestion.** Sales, commissions, logistics, returns, ad spend, payment acquiring, and other expenses are synced automatically with no spreadsheet copy-pasting.
2. **Full deduction sequence.** Every actual cost line is subtracted in order, including reverse logistics on returns and operational fees.
3. **SKU and channel granularity.** Net profit and real cash remaining are shown per product and per sales channel rather than blurred into a store-wide average.
4. **Early detection of silent losers.** Listings that post strong gross revenue while bleeding margin after fees stand out right away instead of at the end of a quarter.

You can see Valyx alongside our other production systems in the [TMV Labs projects section](../../#work). If you are also diversifying beyond marketplaces into direct organic traffic from classic and AI search, see our guide to [GEO optimization for AI search](../geo-optimization-ai-search-websites/).

## Practical Checklist to Audit Your SKU Economics

Before raising ad budgets or reordering inventory, run through seven concrete checks:

1. **Update COGS from actual invoices** rather than an outdated supplier price sheet.
2. **Run the full equation on top SKUs:** revenue minus COGS, commission, two-way logistics, storage, ad spend, payment fees, taxes, and other operating costs.
3. **Check buy-out and return rates per listing** and include reverse shipping directly in unit margin.
4. **Attribute ad spend to individual SKUs** instead of judging campaigns only by a blended store ratio.
5. **Isolate warehouse storage fees on slow movers** so aging stock does not hide inside general overhead.
6. **Split the catalog into three buckets:** clearly profitable, break-even, and net-negative items.
7. **Draw the automation line:** decide which SKUs stay in a spreadsheet and where live API recalculation is now required.

## When a Spreadsheet Is Enough and When You Need a System

You do not need custom analytics software for a handful of products. The practical dividing line is clear:

- **A spreadsheet is enough** when you carry a small catalog, purchase prices stay stable, return rates are low, and you mainly run one-off checks before testing a new product.
- **A live system pays off** when your SKU count grows, fees, logistics, and ad bids shift constantly, and weekly restock or ad decisions depend on knowing exact cash margin without spending hours reconciling CSV exports.

The clearest trigger to switch is simple: you stop trusting your own spreadsheet and start deciding by gut feel. In marketplace unit economics, guessing almost always costs more than building reliable reporting.

If you want a straight look at whether your store needs a cleaner spreadsheet, a bookkeeping tweak, or an API-driven analytics tool like Valyx, message [@cebbit on Telegram](https://t.me/cebbit) or run the demo bot [@tmvlabs_demo_bot](https://t.me/tmvlabs_demo_bot) (it asks 3 quick questions about your niche, bottleneck, and inquiry volume). The initial review takes 15 minutes, a working prototype ships from 3 days, and Custom CRM or SaaS MVPs start from $2,500 (2-4 weeks) with fixed scope and full client ownership of domains, servers, and credentials.

Before you move to the next step: [How to reconcile Wildberries and Ozon payouts when return dates differ](../reconcile-wildberries-ozon-reports/)
