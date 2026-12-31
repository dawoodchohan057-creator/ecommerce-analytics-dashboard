# CommercePulse — Global E-Commerce Analytics Dashboard (2025)

## Live Dashboard
**[Open Live Interactive Dashboard](https://dawoodchohan057-creator.github.io/ecommerce-analytics-dashboard/)**

An interactive Exploratory Data Analysis (EDA) dashboard built with **HTML, CSS, JavaScript, and Plotly.js** — no Python or Node installation required to run it!

## What's Inside
- `index.html` — Main dashboard interface (open directly in any browser)
- `styles.css` — Responsive light/dark theme styling (Teal, Indigo & Emerald palette)
- `app.js` — Live multi-filter engine, 12 reactive Plotly charts, sortable/paginated table, CSV export & custom CSV upload
- `data.js` — Pre-bundled cleaned dataset + real cleaning report metadata (works via `file://` with zero CORS errors)
- `prepare_data.ps1` — PowerShell script that generates `raw_ecommerce_sales.csv`, cleans it, saves `cleaned_ecommerce_sales.csv`, and rebuilds `data.js`
- `data/raw_ecommerce_sales.csv` — Raw dataset (624 rows with duplicates, missing values, casing issues, invalid ages)
- `data/cleaned_ecommerce_sales.csv` — Cleaned dataset (600 ready-to-analyze records across 24 columns)

## How to Run Locally
Simply double-click **`index.html`** in File Explorer to open it in Chrome, Edge, or Firefox.

## Key Features
1. **Multi-Filter Sidebar**: Global search, Country, Product Category, Payment Method, Customer Tier, Shipping Tier, Gender, Age Range, Order Value Range, Reset, Export CSV, and Custom CSV Upload.
2. **6 Dynamic KPI Cards**: Total Orders (+ revenue/profit), Markets Covered, Avg Order Value (+ median), Avg Customer Age (+ range), Repeat Buyer % (+ return rate), Avg Satisfaction (+ avg margin).
3. **12 Interactive Charts**:
   1. Donut Chart — Orders by Product Category
   2. Histogram — Customer Age Distribution (with Mean line)
   3. Line Chart — Monthly Order & Revenue Trend (2025)
   4. Horizontal Bar Chart — Top 15 Markets by Orders
   5. Scatter Plot — Annual Income vs Order Value
   6. Box Plot — Order Value Distribution by Category
   7. Heatmap (Full Width) — Live Feature Correlation Matrix
   8. Stacked Area Chart — Monthly Orders by Category
   9. Count Plot — Frequency of Payment Method
   10. Violin Plot — Satisfaction Score by Shipping Tier
   11. Bonus Bubble Chart — Annual Income vs Profit (size = Quantity)
   12. Bonus Combo Chart — Avg Order Value & Return Rate (%) by Customer Tier
4. **Filtered Data Table**: Sortable columns, pagination, row-count selector, and styled badges.
5. **Cleaning Report**: Real audit trail from 624 raw rows → 600 clean rows with chart, checklist, transformation log, and schema table.
6. **Light / Dark Theme Toggle**: Persisted in `localStorage` and dynamically re-themes all 12 charts.

## Re-running the Data Cleaning Pipeline
To regenerate the CSV files and `data.js`:
```powershell
powershell -ExecutionPolicy Bypass -File .\prepare_data.ps1
```
