# Marketplace Unit Economics Calculator

A client-side web application built for e-commerce and marketplace sellers to calculate per-unit profitability, account for buyout rates and return logistics, visualize break-even thresholds, and compare custom business scenarios in real time.

🔗 **Live Demo:** [https://steady25max.github.io/business-economics-calculator/](https://steady25max.github.io/business-economics-calculator/)

---

## Screenshots

### Dashboard & Per-Unit Cost Breakdown
![Dashboard Overview](screenshots/desktop-overview.png)

### Financial Charts & Scenario Comparison
![Charts and Scenarios](screenshots/charts-scenarios.png)

---

## Key Features

- **Buyout-Adjusted Logistics Modeling:** Automatically calculates shipped-to-sold order ratios (`100 / Buyout Rate %`) to reflect both forward shipping and reverse logistics costs on unbought/returned orders.
- **Real-Time KPI Summary:** Dynamically updates **Net Profit per Unit ($)**, **Net Margin (%)**, **ROI on COGS (%)**, **Monthly Net Profit ($)**, **Monthly Revenue ($)**, and **Break-Even Volume (units)** as you type.
- **Itemized Per-Unit Breakdown:** Displays exact dollar amounts and percentage shares of Selling Price across COGS, Marketplace Commission, Effective Logistics, Ad Spend, and Tax, alongside a monthly contribution reconciliation strip.
- **Interactive Visualizations (Chart.js):**
  - *Unit Price Breakdown:* Horizontal bar chart comparing all cost components against net profit per unit.
  - *Break-Even & Profit Curve:* Linear profit projection from `0` to `2×` planned monthly volume with highlighted break-even and planned sales markers.
- **Side-by-Side Scenario Comparison:** Save up to 3 custom snapshots with editable titles (e.g., *Base*, *Promo Discount*, *Higher Buyout*) to compare key inputs and resulting KPIs.
- **Local Persistence & CSV Export:** Automatically stores inputs and saved scenarios in `localStorage`, supports one-click default reset, and exports a structured UTF-8 `.csv` report for Excel or Google Sheets.
- **Responsive Layout:** Adapts cleanly across desktop, tablet, and smartphone screens.

---

## Core Financial Formulas

- **Commission ($)** = `Selling Price × (Commission % / 100)`
- **Tax ($)** = `Selling Price × (Tax Rate % / 100)`
- **Shipped Units per 1 Sale** = `100 / Buyout Rate %`
- **Effective Logistics ($)** = `(Shipped Units × Forward Logistics) + ((Shipped Units − 1) × Return Logistics)`
- **Total Variable Cost ($)** = `COGS + Commission + Effective Logistics + Ad Spend + Tax`
- **Net Profit per Unit ($)** = `Selling Price − Total Variable Cost`
- **Net Margin (%)** = `(Net Profit per Unit / Selling Price) × 100`
- **ROI (%)** = `(Net Profit per Unit / COGS) × 100`
- **Monthly Net Profit ($)** = `(Net Profit per Unit × Planned Monthly Sales) − Fixed Monthly Costs`
- **Break-Even Volume (units)** = `⌈Fixed Monthly Costs / Net Profit per Unit⌉`

---

## Tech Stack

- **HTML5 & CSS3** — semantic markup, CSS Grid/Flexbox, custom properties, responsive media queries
- **Vanilla JavaScript (ES6+)** — financial calculation engine, input validation, DOM rendering, `localStorage` persistence, CSV generation via Blob API
- **Chart.js (v4.4.7)** — interactive financial charts via CDN
- **Git & GitHub Pages** — version control and static site hosting

---

## Run Locally

No build tools or dependencies required:

```bash
git clone [https://github.com/steady25max/business-economics-calculator.git](https://github.com/steady25max/business-economics-calculator.git)
cd business-economics-calculator
