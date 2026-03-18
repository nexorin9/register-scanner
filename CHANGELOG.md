# Change Log

## v0.1.0 (2026-03-18)

### Initial Release

#### Features
- **Data Import**: Support for Excel/CSV/JSON file uploads
- **Duplicate Detection**: Detect duplicate reporting by department, project, and time window
- **Logic Conflict Detection**: Detect extreme fluctuations, logical relationships, YoY/MoM anomalies
- **Frequent Revision Detection**: Track version history, revision counts, and time intervals
- **AI Assisted Analysis**: Optional integration with Anthropic Claude and OpenAI APIs
- **Frontend Interface**: Interactive Vue 3 + Element Plus web interface
- **Theme Switching**: Light/dark mode support with localStorage persistence
- **Performance Optimization**: Batch processing, progress tracking, streaming, caching

#### Technical Stack
- Backend: Node.js + Express
- Frontend: Vue 3 + Element Plus (CDN)
- Data Processing: ExcelJS + SheetJS
- Testing: Jest + Supertest

#### Files
- `src/server.js` - Express server entry point
- `src/models/` - Data models (ReportRecord, MetricDefinition, Finding)
- `src/rules/` - Detection rules (duplicate, logic, revisions checkers)
- `src/services/llm-service.js` - AI analysis service
- `src/utils/` - Utility functions (excel reader, batch processor, cache manager)
- `public/` - Frontend static files (Vue app)
- `data/` - Sample data files
- `tests/` - Unit and integration tests
