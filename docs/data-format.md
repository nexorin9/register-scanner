# 数据格式说明

## 支持的文件格式

系统支持以下数据格式：

- Excel (.xlsx, .xls)
- CSV (.csv)
- JSON (.json)

## Excel/CSV 格式要求

### 表头列名（区分大小写）

| 列名 | 必填 | 说明 | 示例 |
|------|------|------|------|
| 科室 | 是 | 上报科室名称 | 门诊部、财务科 |
| 科室代码 | 否 | 科室编码 | OP-001、FIN-001 |
| 指标名称 | 是 | 指标中文名称 | 门诊人次、总收入 |
| 指标代码 | 否 | 指标编码 | M001、M002 |
| 周期 | 是 | 上报周期 | 2025-01、2025-Q1 |
| 数值 | 是 | 上报数值 | 15230、4569000 |
| 项目编码 | 否 | 项目编码 | PRJ-2025-001 |
| 版本 | 否 | 版本号 | 1、2、3 |

### 示例数据（Excel/CSV）

```
科室,科室代码,指标名称,指标代码,周期,数值,项目编码,版本
门诊部,OP-001,门诊人次,M001,2025-01,15230,PRJ-2025-001,1
门诊部,OP-001,门诊人次,M001,2025-02,15235,PRJ-2025-001,1
财务科,FIN-001,门诊收入,M002,2025-01,4569000,PRJ-2025-002,1
财务科,FIN-001,住院收入,M003,2025-01,8230000,PRJ-2025-002,1
财务科,FIN-001,总收入,M004,2025-01,10500000,PRJ-2025-002,1
```

### 周期格式支持

- 月报：`YYYY-MM`，例如：`2025-01`、`2025-12`
- 季报：`YYYY-QN`，例如：`2025-Q1`、`2025-Q4`
- 年报：`YYYY`，例如：`2025`

## JSON 格式要求

### 数据结构

```json
{
  "records": [
    {
      "id": "REC-001",
      "period": "2025-01",
      "department": "门诊部",
      "departmentCode": "OP-001",
      "metricId": "M001",
      "metricName": "门诊人次",
      "projectCode": "PRJ-2025-001",
      "value": 15230,
      "timestamp": "2025-02-05T10:30:00Z",
      "version": 1,
      "status": "已提交"
    }
  ],
  "metrics": [
    {
      "id": "M001",
      "name": "门诊人次",
      "category": "门诊",
      "unit": "人次",
      "constraints": {
        "min": 0,
        "integer": true
      },
      "relatedMetrics": ["M002", "M006"]
    }
  ]
}
```

### records 数组字段

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| id | string | 是 | 记录唯一标识 |
| period | string | 是 | 上报周期 |
| department | string | 是 | 科室名称 |
| departmentCode | string | 否 | 科室代码 |
| metricId | string | 是 | 指标ID |
| metricName | string | 是 | 指标名称 |
| projectCode | string | 否 | 项目编码 |
| value | number | 是 | 上报数值 |
| timestamp | string | 否 | 时间戳（ISO 8601） |
| version | number | 否 | 版本号 |
| status | string | 否 | 状态（如：已提交） |

### metrics 数组字段（可选）

| 字段 | 类型 | 说明 |
|------|------|------|
| id | string | 指标ID |
| name | string | 指标名称 |
| category | string | 指标分类 |
| unit | string | 单位 |
| constraints | object | 约束条件 |
| relatedMetrics | array | 相关指标ID列表 |

## 数据验证规则

### 必填字段检查

- Excel/CSV：至少包含"科室"、"指标名称"、"周期"、"数值"四列
- JSON：records 数组中每条记录必须包含必要字段

### 数据类型检查

- 数值：必须为数字类型，不能为负数（除非指标允许）
- 周期：必须为有效格式（YYYY-MM、YYYY-QN 或 YYYY）
- 版本：必须为正整数

### 逻辑检查

- 总收入 = 门诊收入 + 住院收入（如存在相关指标）
- 同一指标 consecutive periods 数值变化不应超过阈值
- 同一数据修改次数不应超过设定阈值

## 文件大小限制

- 单文件最大：50MB
- 超大文件建议分批上传
