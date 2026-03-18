# Register Scanner (Repeat Submission Scanner)

GRA System Submission Efficiency Checker

![GitHub License](https://img.shields.io/github/license/XUNHUAN-MED/register-scanner)
![Node.js](https://img.shields.io/badge/Node.js-18+-green.svg)
![Vue](https://img.shields.io/badge/Vue-3-blue.svg)
![Element Plus](https://img.shields.io/badge/Element_Plus-2.x-orange.svg)

## Overview

The GRA system only checks if submissions meet submission standards, but does not check if submissions are reasonable. This tool focuses on detecting **efficiency issues** in submission data to help hospitals reduce their reporting burden:

- **Duplicate Submission Detection**: Identifies issues where the same metric is reported repeatedly across different reporting periods
- **Logical Contradiction Detection**: Checks for value contradictions in the same metric across different reports (e.g., total revenue ≠ outpatient + inpatient)
- **Frequent Modification Detection**: Identifies inefficient reporting behavior through frequent data modifications
- **Efficiency Report Generation**: Generates detailed efficiency analysis reports

## Core Features

- Excel/CSV/JSON data import
- Multi-dimensional efficiency rule detection (by department, item, time window)
- Generate efficiency reports and statistical dashboards
- Data export (Excel/CSV/JSON)
- AI-assisted analysis (optional - requires API key configuration)
- Light/Dark theme switching
- Browser-side instant analysis

## Functional Description

### Data Upload
Supports importing data in multiple formats:
- Excel files (.xlsx, .xls)
- CSV files (.csv)
- JSON files (.json)

### Efficiency Analysis
- **Duplicate Submissions**: The same metric from the same department has nearly identical values across consecutive reporting periods
- **Logical Contradictions**: Metric interrelationships do not match expected values (e.g., total revenue does not equal the sum of sub-items)
- **Frequent Modifications**: Version number jumps or multiple modifications within 24 hours for the same data

### Efficiency Scoring
The system automatically calculates a report efficiency score (0-100) to help quickly identify departments with serious issues.

## Tech Stack

- **Backend**: Node.js + Express
- **Data Processing**: ExcelJS (Excel parsing), CSV Parser
- **Frontend**: Vue 3 + Element Plus (CDN approach)
- **Charts**: ECharts (problem type distribution chart)
- **AI Analysis (Optional)**: OpenAI API / Anthropic Claude API

## Quick Start

```bash
# Install dependencies
npm install

# Start the server
npm run dev

# Access
Open in browser: http://localhost:3000
```

## Usage Guide

### 1. Upload Data
- Click on the "Data Upload" page
- Drag and drop or select Excel/CSV/JSON files
- The system automatically parses and analyzes the data

### 2. View Analysis Results
- Click on the "Efficiency Analysis" page
- View statistical cards and pie charts
- View high-risk department rankings

### 3. View Efficiency Issues
- Click on the "Efficiency Issues" page
- Filter or search by type
- Click on an issue to view details
- Mark issue status (confirmed/processed)

### 4. Export Reports
- Click on the "Export Report" page
- Select export format (Excel/CSV/JSON)
- Download the efficiency report

## AI-Assisted Analysis

The system supports using AI to generate detailed analysis and improvement suggestions for efficiency issues.

### Configuration Methods

**Method 1: Using Anthropic Claude API**
```bash
export ANTHROPIC_API_KEY="your_api_key_here"
npm run dev
```

**Method 2: Using OpenAI API**
```bash
export OPENAI_API_KEY="your_api_key_here"
export OPENAI_BASE_URL="https://api.openai.com/v1"
npm run dev
```

**Method 3: Using Environment Variable File**
Create a `.env` file:
```
ANTHROPIC_API_KEY=your_api_key_here
OPENAI_API_KEY=your_api_key_here
```

### Notes
- AI analysis is an optional feature; basic functionality can be used without configuring API keys
- It is recommended to prioritize using Anthropic Claude API for better results

## Project Structure

```
register-scanner/
├── src/
│   ├── models/        # Data models
│   │   ├── report-record.js    # Report record model
│   │   ├── metric-definition.js # Metric definition model
│   │   └── finding.js          # Efficiency issue finding model
│   ├── rules/         # Detection rules
│   │   ├── duplicate-checker.js   # Duplicate submission detection
│   │   ├── logic-checker.js       # Logical contradiction detection
│   │   └── revisions-checker.js   # Frequent modification detection
│   ├── utils/         # Utility functions
│   │   └── excel-reader.js       # Excel reading utility
│   ├── services/      # Service layer
│   │   └── llm-service.js        # AI-assisted analysis service
│   └── server.js      # Server entry point
├── public/            # Frontend static files
│   ├── index.html     # Vue3 entry
│   ├── styles.css     # Stylesheet
│   └── js/
│       └── app.js     # Application code
├── data/              # Sample data
├── docs/              # Documentation
├── package.json
└── README.md
```

## Data Format

Supports uploading Excel (.xlsx) or CSV files with the following required format:

| Field | Description | Required |
|-------|-------------|----------|
| 科室 | Reporting Department | Yes |
| 指标名称 | Metric Name | Yes |
| 周期 | Reporting Period (e.g., 2024-01) | Yes |
| 数值 | Reporting Value | Yes |
| 项目编码 | Item Code | No |

## API Documentation

See [docs/api.md](docs/api.md) for details.

### Main Endpoints
- `GET /api/health` - Health check
- `POST /api/upload/excel` - Upload Excel file
- `POST /api/upload/csv` - Upload CSV file
- `GET /api/upload/preview?uploadId=xxx` - Data preview
- `POST /api/analyze` - Start analysis
- `GET /api/export/excel` - Export Excel

## Documentation

See [docs/README.md](docs/README.md) for details.

## Development

```bash
# Run tests
npm test

# Run lint
npm run lint

# Build (if needed)
npm run build
```

## Contributing

Issues and Pull Requests are welcome!

## License

MIT License - see LICENSE file for details.

---

## Support Author

If you find this project helpful, welcome to support me with a donation!

![Buy Me a Coffee](buymeacoffee.png)

**Buy me a coffee (crypto)**

| Currency | Address |
|----------|---------|
| BTC | `bc1qc0f5tv577z7yt59tw8sqaq3tey98xehy32frzd` |
| ETH / USDT | `0x3b7b6c47491e4778157f0756102f134d05070704` |
| SOL | `6Xuk373zc6x6XWcAAuqvbWW92zabJdCmN3CSwpsVM6sd` |
