# Project Plan: Marketplace Unit Economics Calculator

## 1. Overview & Tech Stack
- **Goal:** Build a client-side web application for e-commerce / marketplace sellers to calculate unit economics, account for buyout rates and return logistics, visualize cost structure, and compare custom business scenarios.
- **UI Language:** English.
- **Tech Stack:** Pure HTML5, CSS3, Vanilla JavaScript (ES6+), Chart.js (via CDN in Stage 2). No backend, no build tools, deployable via GitHub Pages.
- **File Structure:**
  - `index.html` — layout and semantic structure
  - `style.css` — clean, modern dashboard styling (desktop + mobile responsive)
  - `script.js` — financial formulas, DOM updates, charts, scenario comparison, and `localStorage`

## 2. Inputs & Exact Financial Formulas

### Input Parameters (with realistic default example values)
1. **Selling Price ($):** `50.00` (final price paid by customer)
2. **COGS / Unit Cost ($):** `14.00` (purchase + packaging cost per unit)
3. **Marketplace Commission (%):** `15` (% of Selling Price)
4. **Forward Logistics ($):** `3.50` (shipping cost per dispatched order)
5. **Return Logistics ($):** `2.50` (reverse shipping cost per unbought/returned order)
6. **Buyout Rate (%):** `75` (% of shipped orders actually bought by customers, clamped between `1%` and `100%`)
7. **Ad Spend / Marketing per Sale ($):** `5.00`
8. **Tax Rate (%):** `6` (% of Selling Price)
9. **Fixed Monthly Costs ($):** `600.00` (storage, software, subscriptions)
10. **Planned Monthly Sales (units):** `120`

### Core Calculation Logic (per 1 Sold Unit)
- `Commission ($)` = `Selling Price * (Commission % / 100)`
- `Tax ($)` = `Selling Price * (Tax Rate % / 100)`
- `Shipped Units per 1 Sale` = `100 / Buyout Rate`
- `Effective Logistics ($)` = `(Shipped Units per 1 Sale * Forward Logistics) + ((Shipped Units per 1 Sale - 1) * Return Logistics)`
- `Total Variable Cost per Unit ($)` = `COGS + Commission ($) + Effective Logistics ($) + Ad Spend + Tax ($)`
- `Net Profit per Unit ($)` = `Selling Price - Total Variable Cost per Unit ($)`
- `Net Margin (%)` = `(Net Profit per Unit / Selling Price) * 100` (if `Selling Price > 0`, else `0`)
- `ROI (%)` = `(Net Profit per Unit / COGS) * 100` (if `COGS > 0`, else `0`)
- `Monthly Revenue ($)` = `Selling Price * Planned Monthly Sales`
- `Monthly Net Profit ($)` = `(Net Profit per Unit * Planned Monthly Sales) - Fixed Monthly Costs`
- `Break-Even Volume (units)` = `Math.ceil(Fixed Monthly Costs / Net Profit per Unit)` (if `Net Profit per Unit > 0`, otherwise display `"Unprofitable unit"`)

## 3. Development Stages

### Stage 1: Core Layout & Exact Unit Economics Math (MVP)
- Build a clean two-column layout: input controls on the left, KPI summary cards + itemized per-unit cost breakdown table on the right.
- Populate inputs with realistic default values so results appear immediately on page load.
- Recalculate all metrics dynamically on every input change (`input` event) with proper validation against empty fields, negative numbers, or division by zero.
- Highlight positive profit in green and negative profit/margin in red.

### Stage 2: Data Visualization (Chart.js)
- Integrate Chart.js via CDN.
- Add a **Unit Price Breakdown** chart (Doughnut or Horizontal Bar) showing how Selling Price splits into COGS, Commission, Effective Logistics, Ad Spend, Tax, and Net Profit.
- Add a **Break-Even & Profit Curve** (Line Chart) plotting Monthly Net Profit across different sales volumes (from `0` to `2x` Planned Monthly Sales).

### Stage 3: Manual Scenario Comparison
- Add a `"Save Current as Scenario"` button allowing the user to store up to 3 custom scenarios (e.g., *Base*, *Scenario 2*, *Scenario 3*) with editable scenario names.
- Display a clean side-by-side comparison table showing key inputs and resulting KPIs (`Net Profit/Unit`, `Net Margin %`, `ROI %`, `Monthly Net Profit`, `Break-Even Units`) with ability to delete a scenario.

### Stage 4: Persistence, CSV Export & Mobile Polish
- Auto-save current input values and saved scenarios to `localStorage` so data persists after page reload.
- Add `"Reset Defaults"` and `"Export Report (CSV)"` buttons.
- Audit and refine responsive CSS rules for screens under `768px` so inputs, cards, charts, and tables stack cleanly on smartphones.
