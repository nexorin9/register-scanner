# API 文档

## 基础信息

- **Base URL**: `http://localhost:3000`
- **数据格式**: JSON
- **编码**: UTF-8

## 通用响应格式

### 成功响应

```json
{
  "success": true,
  "data": {},
  "timestamp": "2025-03-18T12:00:00Z"
}
```

### 错误响应

```json
{
  "success": false,
  "error": {
    "code": "INVALID_FILE",
    "message": "文件格式不正确"
  },
  "timestamp": "2025-03-18T12:00:00Z"
}
```

## 接口列表

---

## 健康检查

### GET /api/health

检查服务器运行状态。

**响应示例**

```json
{
  "status": "ok",
  "timestamp": "2025-03-18T12:00:00Z",
  "service": "register-scanner-api"
}
```

---

## 文件上传

### POST /api/upload/excel

上传 Excel 文件。

**请求**

- Content-Type: `multipart/form-data`

**参数**

| 参数名 | 类型 | 必填 | 说明 |
|--------|------|------|------|
| file | File | 是 | Excel 文件（.xlsx, .xls） |

**响应示例**

```json
{
  "success": true,
  "data": {
    "uploadId": "upload_123456",
    "filename": "sample.xlsx",
    "rows": 100,
    "columns": 8,
    "preview": [
      {
        "id": "REC-001",
        "period": "2025-01",
        "department": "门诊部",
        "metricName": "门诊人次",
        "value": 15230
      }
    ]
  }
}
```

### POST /api/upload/csv

上传 CSV 文件。

**请求**

- Content-Type: `multipart/form-data`

**参数**

| 参数名 | 类型 | 必填 | 说明 |
|--------|------|------|------|
| file | File | 是 | CSV 文件 |

**响应示例**

```json
{
  "success": true,
  "data": {
    "uploadId": "upload_123457",
    "filename": "sample.csv",
    "rows": 100,
    "columns": 8,
    "preview": []
  }
}
```

### POST /api/upload/json

上传 JSON 文件。

**请求**

- Content-Type: `multipart/form-data`

**参数**

| 参数名 | 类型 | 必填 | 说明 |
|--------|------|------|------|
| file | File | 是 | JSON 文件 |

**响应示例**

```json
{
  "success": true,
  "data": {
    "uploadId": "upload_123458",
    "filename": "sample.json",
    "records": 100,
    "preview": []
  }
}
```

### GET /api/upload/preview?uploadId={id}

获取数据预览。

**参数**

| 参数名 | 类型 | 必填 | 说明 |
|--------|------|------|------|
| uploadId | string | 是 | 上传ID |

**响应示例**

```json
{
  "success": true,
  "data": {
    "uploadId": "upload_123456",
    "totalRows": 100,
    "previewRows": [
      {
        "id": "REC-001",
        "period": "2025-01",
        "department": "门诊部",
        "metricName": "门诊人次",
        "value": 15230
      }
    ]
  }
}
```

---

## 分析接口

### POST /api/analyze

开始分析上传的数据。

**请求Body**

```json
{
  "uploadId": "upload_123456",
  "options": {
    "duplicate": {
      "periodThreshold": 3,
      "valueThreshold": 1
    },
    "logic": {
      "growthThreshold": 100,
      "tolerance": 0.01
    },
    "revisions": {
      "maxVersions": 3
    }
  }
}
```

**参数说明**

| 参数 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| uploadId | string | - | 上传ID |
| options.duplicate.periodThreshold | number | 3 | 连续上报期数阈值 |
| options.duplicate.valueThreshold | number | 1 | 数值变化阈值（%） |
| options.logic.growthThreshold | number | 100 | 增长阈值（%） |
| options.logic.tolerance | number | 0.01 | 逻辑误差容忍度 |
| options.revisions.maxVersions | number | 3 | 最大版本数 |

**响应示例**

```json
{
  "success": true,
  "data": {
    "analysisId": "ana_123456",
    "uploadId": "upload_123456",
    "timestamp": "2025-03-18T12:00:00Z",
    "statistics": {
      "totalRecords": 100,
      "totalFindings": 15,
      "duplicateCount": 5,
      "logicConflictCount": 8,
      "revisionCount": 2,
      "efficiencyScore": 85
    },
    "highRiskDepartments": [
      {
        "department": "药房",
        "score": 45,
        "findingsCount": 8
      }
    ],
    "findings": []
  }
}
```

### GET /api/analyze/results?analysisId={id}

获取分析结果。

**参数**

| 参数名 | 类型 | 必填 | 说明 |
|--------|------|------|------|
| analysisId | string | 是 | 分析ID |

**响应示例**

```json
{
  "success": true,
  "data": {
    "analysisId": "ana_123456",
    "statistics": {},
    "findings": [
      {
        "id": "find_001",
        "type": "DUPLICATE",
        "severity": "HIGH",
        "description": "药房的指标 药品收入 连续 3 期数值几乎不变",
        "involvedRecords": ["REC-008", "REC-009", "REC-010"],
        "details": {},
        "status": "pending"
      }
    ],
    "highRiskDepartments": []
  }
}
```

---

## 导出接口

### GET /api/export/excel

导出为 Excel 文件。

**参数**

| 参数名 | 类型 | 必填 | 说明 |
|--------|------|------|------|
| analysisId | string | 是 | 分析ID |
| scope | string | 否 | 导出范围（current/all），默认 current |

**响应**

返回 Excel 文件流，Content-Type: `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`

### GET /api/export/csv

导出为 CSV 文件。

**参数**

| 参数名 | 类型 | 必填 | 说明 |
|--------|------|------|------|
| analysisId | string | 是 | 分析ID |
| scope | string | 否 | 导出范围（current/all），默认 current |

**响应**

返回 CSV 文件流，Content-Type: `text/csv`

### GET /api/export/json

导出为 JSON 文件。

**参数**

| 参数名 | 类型 | 必填 | 说明 |
|--------|------|------|------|
| analysisId | string | 是 | 分析ID |
| scope | string | 否 | 导出范围（current/all），默认 current |

**响应**

返回 JSON 文件流，Content-Type: `application/json`

---

## 错误码

| 错误码 | 说明 |
|--------|------|
| INVALID_FILE | 文件格式不正确 |
| FILE_TOO_LARGE | 文件超过50MB限制 |
| MISSING_FIELDS | 缺少必要字段 |
| DATA_PARSE_ERROR | 数据解析失败 |
| UPLOAD_NOT_FOUND | 上传记录不存在 |
| ANALYSIS_NOT_FOUND | 分析记录不存在 |
| INTERNAL_ERROR | 服务器内部错误 |
