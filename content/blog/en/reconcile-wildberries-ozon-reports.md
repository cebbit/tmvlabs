---
slug: reconcile-wildberries-ozon-reports
lang: en
altSlug: sravnenie-otchetov-wildberries-ozon
title: How to reconcile Wildberries and Ozon payouts when return dates differ
metaTitle: How to reconcile Wildberries and Ozon payouts when return dates differ
description: A practical way to reconcile Wildberries and Ozon payouts when returns land in different periods. Which dates to separate, what key to match on, and where this method stops helping.
publishedAt: 2026-12-29
updatedAt: 2026-12-29
category: Analytics
tags: ["analytics", "marketplaces", "wildberries", "ozon", "payout reconciliation"]
readingTime: 8
ogImage: assets/shots/en/valyx-real.jpg
tldr: If a return lands in a different period, do not compare payout and revenue by one date filter. Split three timelines: sale or redemption, return, and actual payout. Match rows by order or operation, and keep payout periods for cash control, not for judging profit.
keywords: ["wildberries and ozon analytics", "wildberries payout reconciliation", "ozon payout reconciliation", "marketplace returns analytics", "wildberries ozon reports"]
author: Maxim Tishchenko
authorRole: Founder of TMV Labs
ctaTitle: Need a reconciliation model you can trust
ctaText: If revenue, returns, and payouts keep disagreeing, show me the exports you use now. I can help you choose the right logic and see what is worth automating. Message @cebbit, try @tmvlabs_demo_bot, or see how we handle this work: ../../#work
faq:
  - q: Can I reconcile everything by payout date only?
    a: No, payout date helps with cash, but it does not explain order economics or return timing.
  - q: What should be the main reconciliation key?
    a: Use an order or operation identifier, not just the reporting period.
  - q: Why is the payout lower than revenue for the same month?
    a: Returns, deductions, and settlement shifts may belong to another period.
  - q: Can one model cover both WB and Ozon?
    a: Yes, if you first map their fields into one shared event structure.
  - q: When does manual reconciliation become risky?
    a: When you merge several exports by hand and no longer trust the final profit figure.
---

## Short answer and task limits

Yes, you can reconcile them. But not by one date.

The main risk is simple: return, deduction, and payout often sit in different periods. If you force them into one month, the numbers will conflict even when the source data is fine.

You need three timelines:

- sale or redemption date
- return date
- actual payout date

Then split the task in two.  
Order economics in one report.  
Cash movement in another.

## How the solution works

I would not compare payout and revenue one to one. That creates noise fast.

A workable setup looks like this:

1. keep each movement as a separate row
2. match rows by order or operation
3. keep event type separate
4. build two reports instead of one

The first report answers where profit sits.  
The second shows when money arrived.

Those are different questions. If you mix them in one sheet, you may get a total but not the reason.

### What data and rules you need so the debate stops later

At minimum, collect these fields:

- order number or another stable key
- sale or redemption date
- return date
- deduction date
- payout date
- sale amount
- return amount
- commission
- logistics and other deductions
- platform
- operation status

Then define the rules. Without that, the reconciliation breaks by the second month.

Lock down what counts as:

- revenue of the period
- return of the period
- deduction of the period
- cash received in the period

If you skip this step, the team will keep arguing about labels, not errors.

## Where reconciliation fails if you use one period only

The most common failure mode is boring, but expensive:

- an order is redeemed in one period
- the return is processed later
- the deduction appears in another report
- the payout is adjusted in the next cycle

So revenue shows up in January, the return lands in February, and cash changes in March. One monthly filter will not explain that.

A second risk appears here. You may reconcile payouts neatly and still get the profit conclusion wrong. That usually happens when returns, commissions, and logistics enter your management model under different rules. If the real question is no longer just payouts but margin, check [our guide to marketplace unit economics and net profit](../marketplace-unit-economics-net-profit-analytics/). That link matters exactly at this decision point.

## Comparing the options

There are three solid approaches. The right one depends on what you need to see first.

| Option | What you do | Pros | Cons | Best fit |
|---|---|---|---|---|
| Reconcile by payout date | Track actual money in and deductions in the period | Fast, useful for cash control | Does not explain order profit | When the main pain is money on hand |
| Reconcile by event dates | Separate sale, return, deduction, and payout | Shows where the mismatch starts | Needs cleaner data structure | When analytics accuracy matters |
| Hybrid model | Build two reports: economics and cash | Explains both profit and cash | Longer setup, harder to shape | When several marketplaces outgrow manual work |

In practice, the choice is usually between two modes.

Either you need quick cash visibility.  
Or you want cash and profit explained together.

The second path is heavier at the start. It removes repeated disputes later.

## Implementation checklist without extra theory

- Decide what you reconcile first: profit or cash
- Fix the order or operation key used for matching
- Separate sale, return, and payout dates
- Map WB and Ozon exports into one structure
- Split commissions and deductions into event types
- Build a test period with known returns
- Check partial returns and adjustments
- Align rules with bookkeeping and management reporting
- Set up recurring reconciliation without manual rewrites
- Prepare a table or dashboard the team trusts

## What to test before automation or the model will break at the edges

Most failures do not hide in average orders. They hide at the edges.

Check these cases separately:

- partial returns
- several deductions for one order
- retroactive adjustments
- different statuses for the same operation across platforms
- empty or changing identifiers

This is where trust in the report usually collapses.  
This is where manual work starts eating hours.

If you already see that the issue is not formulas but the process around collecting and merging data, the next useful question is where automation should start. We cover that in [how small business automation should start](../small-business-automation-where-to-start/).

## Real case and limits

I will not invent a case. The task card does not include a verified real one.

But the limit matters more than an example here. There is no universal number called "correct monthly payout" without context. Usually you have at least:

- sales for the period
- returns for the period
- deductions posted in the period
- actual payout received in the period

All four can be correct at the same time and still not match each other.

A good result looks different. You take any mismatch and explain it through one event chain for one specific order.

If everything still lives in Excel and filters, start small. Take one period and twenty disputed orders. That is usually enough to find where the logic breaks.

If you want me to review your exports and decide what should stay manual and what should move into automation, message @cebbit, try @tmvlabs_demo_bot, or go straight to the implementation format here: [../../#work](../../#work).
