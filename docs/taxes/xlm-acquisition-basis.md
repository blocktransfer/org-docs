---
title: XLM Acquisition Basis
description: Running acquisition ledger for XLM purchased with USDC.
---

# XLM Acquisition Basis

This running schedule documents known XLM acquisitions for tax-basis reconciliation. Download the [acquisition ledger CSV](/ref/financials/xlm-acquisition-basis.csv) to work with the data in a spreadsheet.

Account: [GD2O…PRCY](https://stellar.expert/explorer/public/account/GD2OUJ4QKAPESM2NVGREBZTLFJYMLPCGSUHZVRMTQMF5T34UODVHPRCY).

## Acquisition ledger

| Date (UTC) | Offer | Executions | XLM acquired | USDC paid | USD per XLM (est.) | Running XLM acquired | Running USD basis (est.) |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 2022-09-16 | [1064283282](https://stellar.expert/explorer/public/offer/1064283282) | 1 | 0.0333664 | 0.0034283 | 0.10274707 | 0.0333664 | 0.0034283 |
| 2024-06-14 | [1562586121](https://stellar.expert/explorer/public/offer/1562586121) | 5 | 28342.6000006 | 2750.0000000 | 0.09702709 | 28342.6333670 | 2750.0034283 |
| 2024-07-04 | [1576079701](https://stellar.expert/explorer/public/offer/1576079701) | 13 | 33319.4997008 | 3000.0000000 | 0.09003737 | 61662.1330678 | 5750.0034283 |

The 2024 purchases total 61,662.0997014 XLM for 5,750 USDC. Across all three recorded offers, the weighted acquisition price is approximately $0.09325015 per XLM.

## Reconciliation

| Item | XLM |
| --- | ---: |
| Recorded acquisitions | 61,662.1330678 |
| [Soroban Domains deposits](/ref/financials/2025/xlm-deposits.csv) | 70,325.2800000 |
| Difference requiring reconciliation | 8,663.1469322 |

The difference is not evidence of zero basis or a missing purchase of exactly that amount. Reconcile opening holdings, transfers, fees, and other acquisitions or dispositions before determining tax lots or remaining basis.

## Method and maintenance

The initial rows are aggregated by offer from two Stellar Expert trade exports dated December 8, 2026. The offer links provide execution histories. Only executions in which the specified account received XLM and paid Circle USDC are included. USD estimates assume one USDC equals one USD; confirm actual transaction-date USD values and applicable fees before using the schedule for a return.

Append new verified acquisitions chronologically, retaining source links and exact quantities. Update both this table and its downloadable CSV, recompute running totals, and record corrections without treating transfers or domain deposits as purchases. This schedule tracks gross documented acquisitions, not remaining tax lots, realized gains, or year-end market value. It does not establish a complete or filed tax basis.
