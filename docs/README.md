# 使用文档

欢迎使用重复上报扫描仪（Register Scanner）- GRA上报效率检查工具。

本文档介绍如何安装、配置和使用本工具。

## 目录

- [快速开始](getting-started.md) - 5分钟快速上手
- [数据格式说明](data-format.md) - 上传数据的格式要求
- [API 文档](api.md) - 后端 API 接口说明
- [常见问题](faq.md) - 常见问题解答

## 快速开始

```bash
# 1. 安装依赖
npm install

# 2. 启动服务器
npm run dev

# 3. 访问系统
浏览器打开: http://localhost:3000
```

## 功能概览

本工具用于检测 GRA 系统上报数据中的**效率问题**：

| 功能 | 说明 |
|------|------|
| 重复上报检测 | 同一指标连续多期数值几乎不变 |
| 逻辑矛盾检测 | 指标间逻辑关系错误（如总收入≠门诊+住院） |
| 频繁修改检测 | 同一数据修改超过阈值 |
| 效率评分 | 计算0-100分的效率得分 |
| AI辅助分析 | 可选，使用 AI 生成详细分析报告 |

## 数据上传

支持多种格式：

- **Excel**: .xlsx, .xls
- **CSV**: .csv
- **JSON**: .json

示例数据位于 `data/` 目录：
- `sample-upload.xlsx`
- `sample-upload.csv`
- `sample-upload.json`

## 项目结构

```
register-scanner/
├── docs/              # 本文档目录
│   ├── getting-started.md
│   ├── data-format.md
│   ├── api.md
│   └── faq.md
├── src/               # 源代码
│   ├── models/        # 数据模型
│   ├── rules/         # 检测规则
│   ├── utils/         # 工具函数
│   ├── services/      # 服务层
│   └── server.js      # 服务器入口
├── public/            # 前端文件
├── data/              # 示例数据
└── package.json
```

## 开发相关

```bash
# 运行测试
npm test

# 代码检查
npm run lint

# 启动开发服务器
npm run dev
```

## 技术栈

- **后端**: Node.js + Express
- **数据处理**: ExcelJS, CSV Parser
- **前端**: Vue 3 + Element Plus
- **图表**: ECharts

## 许可证

MIT License
