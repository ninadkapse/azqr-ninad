# Azure Landing Assessment

**Azure Quick Review — Compliance & Recommendations Viewer**

A professional web application that visualizes [Azure Quick Review (AZQR)](https://github.com/Azure/azqr) scan results with an integrated AI Assistant powered by Azure OpenAI.

🔗 **Live Demo**: [https://azqrndemo.azurewebsites.net](https://azqrndemo.azurewebsites.net)

## Features

### 📊 Dashboard
- **Drag-and-drop upload** of AZQR Excel (.xlsx) reports
- **9 interactive tabs** with professional Azure-themed UI:
  - **Overview** — Summary cards + Chart.js doughnut/bar/pie charts
  - **Recommendations** — Full list with impact filter chips (All/High/Medium/Low)
  - **Impacted Resources** — Filterable by impact level
  - **Resource Types** — With distribution charts
  - **Inventory** — Full searchable resource list
  - **Azure Policy** — Non-compliant states
  - **Defender Recommendations** — Security findings with impact filters
  - **Costs** — Service breakdown with cost charts
  - **🤖 AI Assistant** — Natural language Q&A about your AZQR data
- **Export** any table to CSV
- **Search & Filter** across all tabs
- **Responsive** — Works on desktop and mobile

### 🤖 AI Assistant
- Powered by **Azure OpenAI (GPT-4o-mini)**
- Authenticated via **Managed Identity** (DefaultAzureCredential)
- Full context of uploaded AZQR data injected into system prompt
- Pre-built suggestion cards for common queries:
  - Top 5 critical recommendations
  - Compliance score analysis
  - Cost optimization opportunities
  - Security posture assessment
- Markdown-rendered responses with streaming

## Quick Start (Local)

```bash
pip install -r requirements.txt
python app.py
```

Then open [http://localhost:5000](http://localhost:5000)

> **Note**: The AI Assistant requires Azure OpenAI configuration (see below). The dashboard works without it.

## Deploy to Azure Web App

### 1. Create Azure Resources

```bash
# Create resource group
az group create --name <your-rg> --location centralus

# Create Web App
az webapp up --name <your-app-name> --resource-group <your-rg> --runtime "PYTHON:3.11" --sku B1

# Enable System Managed Identity
az webapp identity assign --name <your-app-name> --resource-group <your-rg>
```

### 2. Set Up Azure OpenAI (for AI Assistant)

```bash
# Create Azure OpenAI resource
az cognitiveservices account create \
  --name <openai-name> \
  --resource-group <your-rg> \
  --kind OpenAI \
  --sku S0 \
  --location eastus

# Deploy GPT-4o-mini model
az cognitiveservices account deployment create \
  --name <openai-name> \
  --resource-group <your-rg> \
  --deployment-name gpt-4o-mini \
  --model-name gpt-4o-mini \
  --model-version "2024-07-18" \
  --model-format OpenAI \
  --sku-capacity 50 \
  --sku-name GlobalStandard

# Assign "Cognitive Services OpenAI User" role to Web App identity
WEBAPP_IDENTITY=$(az webapp identity show --name <your-app-name> --resource-group <your-rg> --query principalId -o tsv)
OPENAI_ID=$(az cognitiveservices account show --name <openai-name> --resource-group <your-rg> --query id -o tsv)

az role assignment create \
  --assignee $WEBAPP_IDENTITY \
  --role "Cognitive Services OpenAI User" \
  --scope $OPENAI_ID
```

### 3. Configure App Settings

```bash
az webapp config appsettings set --name <your-app-name> --resource-group <your-rg> --settings \
  AZURE_OPENAI_ENDPOINT="https://<openai-name>.openai.azure.com/" \
  AZURE_OPENAI_DEPLOYMENT="gpt-4o-mini" \
  SECRET_KEY="<random-secret>"
```

### 4. Set Startup Command

In Azure Portal → Configuration → General Settings → Startup Command:

```
gunicorn --bind=0.0.0.0 --timeout 600 --workers=4 app:app
```

### 5. Deploy Code

```bash
# Option A: ZIP Deploy
zip -r deploy.zip . -x ".git/*" "__pycache__/*" "uploads/*" "*.xlsx"
az webapp deployment source config-zip --resource-group <your-rg> --name <your-app-name> --src deploy.zip

# Option B: GitHub Actions (set up via Azure Portal → Deployment Center)
```

## How to Generate AZQR Data

1. Install [azqr](https://github.com/Azure/azqr)
2. Run: `azqr scan`
3. Upload the generated `.xlsx` file to the dashboard

## Architecture

```
┌─────────────────────────────────────────────┐
│           Azure Web App (B1 Linux)          │
│  ┌───────────────────────────────────────┐  │
│  │  Flask App (Gunicorn)                 │  │
│  │  ├── Upload & Parse AZQR Excel        │  │
│  │  ├── Dashboard (9 tabs + charts)      │  │
│  │  └── /api/chat → Azure OpenAI         │  │
│  └───────────────────────────────────────┘  │
│         │ Managed Identity                  │
│         ▼                                   │
│  ┌───────────────┐                          │
│  │ Azure OpenAI  │ GPT-4o-mini              │
│  │ (East US)     │ DefaultAzureCredential   │
│  └───────────────┘                          │
└─────────────────────────────────────────────┘
```

## Technology Stack

- **Backend**: Python Flask, OpenAI SDK, azure-identity
- **Frontend**: Bootstrap 5, Chart.js, Bootstrap Icons, marked.js
- **AI**: Azure OpenAI (GPT-4o-mini) via Managed Identity
- **Auth**: DefaultAzureCredential (no API keys)
- **Deployment**: Azure Web App (Linux B1) with Gunicorn
- **Excel Parsing**: openpyxl (direct cell access for AZQR compatibility)

## Key Technical Notes

- AZQR Excel files generated by Go's `excelize` library require `read_only=False` and direct cell access (`ws.cell()`) — `iter_rows(values_only=True)` returns `None` for headers
- File streams under Gunicorn aren't seekable — must buffer with `BytesIO(file.read())`
- Azure subscription policy may disable key-based auth on OpenAI — use Managed Identity with `DefaultAzureCredential` + `get_bearer_token_provider`
- AI client init is lazy (`get_ai_client()`) to avoid blocking Web App startup (B1 has ~60s startup limit)

## License

MIT
