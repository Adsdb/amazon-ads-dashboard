# Amazon Ads Dashboard — GitHub Pages Static Edition

This version runs as a **static website** on GitHub Pages.
There is **no Python backend** and **no `Reports.db`**.

## What it reads
Put your files inside the `data/` folder and update `data/data-manifest.json`.

Supported inputs:
- CSV
- JSON

Expected report sources:
- `brand_display`
- `advertised_product`
- `search_term`

You can point each source to a CSV or JSON file.

## Data manifest format

```json
{
  "siteName": "My Amazon Ads Dashboard",
  "brand_display": { "type": "csv", "path": "./data/brand_display.csv" },
  "advertised_product": { "type": "csv", "path": "./data/advertised_product.csv" },
  "search_term": { "type": "csv", "path": "./data/search_term.csv" }
}
```

## JSON format
You can use either:

```json
[
  { "Campaign Name": "Campaign A", "Spend": 120, "7 Day Total Sales ": 500 }
]
```

or

```json
{
  "rows": [
    { "Campaign Name": "Campaign A", "Spend": 120, "7 Day Total Sales ": 500 }
  ]
}
```

## How to publish on GitHub Pages

### Option 1 — easiest
1. Create a new GitHub repo.
2. Upload all files from this folder to the repo root.
3. In GitHub, go to **Settings → Pages**.
4. Under **Build and deployment**, choose **GitHub Actions**.
5. Push once more if needed.

The included workflow in `.github/workflows/pages.yml` will publish the site.

### Option 2 — branch publish
You can also publish directly from the repository root or `/docs` if you do not want GitHub Actions.

## Replace demo data
Replace:
- `data/brand_display.csv`
- `data/advertised_product.csv`
- `data/search_term.csv`

Then commit and push.

## Notes
- Reverse lookup is computed in the browser.
- All filters and summaries are client-side.
- Custom table builder supports both summary and pivot layout.
- `.xlsx` export uses SheetJS loaded in the browser.
