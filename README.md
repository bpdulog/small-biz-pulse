# SmallBiz Pulse

A **zero-build, privacy-first GitHub Pages template** designed to help small business owners understand their financial condition, cash runway, margins, and what-if scenarios—without needing an accounting degree.

## Features

- **Financial Health Score (0–100):** Transparent scoring across Profitability, Liquidity, Cash Runway, and Break-Even Cushion, paired with plain-English takeaways.
- **Performance & Profit Breakdown:** Interactive 12-month Revenue, Expenses, and Net Profit SVG chart + *"Where Every Dollar Goes"* breakdown.
- **Cash Flow & Working Capital:** Visual comparison of Current Assets vs. Current Liabilities, Current Ratio, Quick Ratio, and Zero-Revenue Cash Buffer.
- **"What-If" Scenario Simulator:** Interactive sliders to test price/revenue changes, COGS shifts, overhead cuts, or a new hire before committing.
- **Hybrid Data Model (Privacy-First):**
  - Ships with realistic demo data in [`data/demo.json`](data/demo.json) so visitors can explore immediately.
  - Anyone can edit numbers in-browser or upload a CSV/JSON—data stays 100% in `localStorage` and never leaves the browser.
  - Fork the repo and edit `data/demo.json` if you want to publish a customized default (use a private repo if committing real company numbers).
- **Zero Dependencies & Print-Ready:** Pure HTML, CSS, and Vanilla JS. No Node.js, no bundler, no external CDNs, and includes a clean `@media print` layout for PDF exports.

## Quick Start (GitHub Pages)

1. **Fork or copy** this repository to your GitHub account.
2. *(Optional)* Edit [`data/demo.json`](data/demo.json) with your business name, balance sheet snapshot, and monthly P&L numbers.
3. Go to **Settings → Pages → Deploy from a branch**, choose `main` and `/ (root)`, and click **Save**.
4. Your dashboard will be live at `https://<your-username>.github.io/<repo-name>/`.

## CSV Format

You can import any `.csv` file with the following header columns (see [`data/sample-template.csv`](data/sample-template.csv)):

```csv
month,revenue,cogs,payroll,rentAndUtilities,marketing,otherOpex
2026-11,58400,22776,13800,3950,3250,2800
```

## Project Structure

```text
small-biz-pulse/
├── index.html                 # Dashboard shell & data modal
├── styles.css                 # Responsive & print-friendly styles
├── data/
│   ├── demo.json              # Default demo dataset
│   └── sample-template.csv    # Sample CSV for import
├── js/
│   ├── finance.js             # Financial ratios, health score, simulator & CSV parser
│   ├── charts.js              # Zero-dependency SVG charts & breakdowns
│   └── app.js                 # State, localStorage persistence & UI wiring
└── README.md
```
