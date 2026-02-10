# AZQR Dashboard

Azure Quick Review (AZQR) Compliance Dashboard — a web application that visualizes AZQR scan results.

## Features

- **Upload** AZQR Excel (.xlsx) or CSV ZIP reports
- **Interactive Dashboard** with 8 tabs:
  - Overview (summary cards + charts)
  - Recommendations (filterable, sortable)
  - Impacted Resources
  - Resource Types (with charts)
  - Inventory (full searchable list)
  - Azure Policy (non-compliant states)
  - Defender Recommendations
  - Costs (with service breakdown charts)
- **Export** any table to CSV
- **Search & Filter** across all tabs
- **Responsive** — works on desktop and mobile

## Quick Start (Local)

```bash
pip install -r requirements.txt
python app.py
```

Then open http://localhost:5000

## Deploy to Azure Web App

### Option 1: Azure CLI

```bash
az webapp up --name <your-app-name> --resource-group <your-rg> --runtime "PYTHON:3.11"
```

### Option 2: ZIP Deploy

```bash
zip -r deploy.zip . -x ".git/*" "__pycache__/*" "uploads/*"
az webapp deployment source config-zip --resource-group <rg> --name <app> --src deploy.zip
```

### Option 3: GitHub Actions

Set up continuous deployment from your GitHub repo via the Azure Portal.

### Configuration

Set the startup command in Azure Portal → Configuration → General Settings:

```
gunicorn --bind=0.0.0.0 --timeout 600 --workers=4 app:app
```

Set the environment variable `SECRET_KEY` to a secure random string.

## How to Generate AZQR Data

1. Install [azqr](https://github.com/Azure/azqr)
2. Run: `azqr scan`
3. Upload the generated `.xlsx` file to this dashboard

## Technology Stack

- **Backend**: Python Flask
- **Frontend**: Bootstrap 5, Chart.js, Bootstrap Icons
- **Deployment**: Azure Web App (Linux) with Gunicorn
