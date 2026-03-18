# 重复上报扫描仪 (Register Scanner)

GRA系统上报效率检查工具

![GitHub License](https://img.shields.io/github/license/XUNHUAN-MED/register-scanner)
![Node.js](https://img.shields.io/badge/Node.js-18+-green.svg)
![Vue](https://img.shields.io/badge/Vue-3-blue.svg)
![Element Plus](https://img.shields.io/badge/Element_Plus-2.x-orange.svg)

## 项目简介

GRA系统只检查"是否符合上报标准"，但不检查"上报是否合理"。本工具专注于检测上报数据中的**效率问题**，帮助医院减轻上报负担：

- **重复上报检测**：发现同一指标在不同周期重复上报的问题
- **逻辑矛盾检测**：检查同一指标在不同报表中数值矛盾（如总收入≠门诊+住院）
- **频繁修改检测**：识别同一数据频繁修改的低效上报行为
- **效率报告生成**：生成详细的效率分析报告

## 核心功能

- Excel/CSV/JSON 数据导入
- 多维度效率规则检测（科室/项目/时间窗口）
- 生成效率报告和统计面板
- 数据导出（Excel/CSV/JSON）
- AI辅助分析（可选 - 需配置API密钥）
- 亮色/暗色主题切换
- 浏览器端即时分析

## 功能说明

### 数据上传
支持多种格式的数据导入：
- Excel 文件（.xlsx, .xls）
- CSV 文件（.csv）
- JSON 文件（.json）

### 效率分析
- **重复上报**：同一科室同一指标连续多期数值几乎不变
- **逻辑矛盾**：指标间逻辑关系不符合预期（如总收入不等于分项之和）
- **频繁修改**：同一数据版本号跳跃或24小时内多次修改

### 效率评分
系统自动计算报表效率得分（0-100分），帮助快速识别问题严重的科室。

## 技术栈

- **后端**: Node.js + Express
- **数据处理**: ExcelJS (Excel解析), CSV Parser
- **前端**: Vue 3 + Element Plus (CDN方式)
- **图表**: ECharts (问题类型分布图)
- **AI分析 (可选)**: OpenAI API / Anthropic Claude API

## 快速开始

```bash
# 安装依赖
npm install

# 启动服务器
npm run dev

# 访问
浏览器打开: http://localhost:3000
```

## 使用说明

### 1. 上传数据
- 点击"数据上传"页面
- 拖拽或选择Excel/CSV/JSON文件
- 系统自动解析并分析数据

### 2. 查看分析结果
- 点击"效率分析"页面
- 查看统计卡片和饼图
- 查看高风险科室排名

### 3. 查看效率问题
- 点击"效率问题"页面
- 按类型筛选或搜索
- 点击问题查看详情
- 标记问题状态（确认/处理）

### 4. 导出报告
- 点击"导出报告"页面
- 选择导出格式（Excel/CSV/JSON）
- 下载效率报告

## AI辅助分析

系统支持使用AI生成效率问题的详细分析和改进建议。

### 配置方式

**方式1：使用Anthropic Claude API**
```bash
export ANTHROPIC_API_KEY="your_api_key_here"
npm run dev
```

**方式2：使用OpenAI API**
```bash
export OPENAI_API_KEY="your_api_key_here"
export OPENAI_BASE_URL="https://api.openai.com/v1"
npm run dev
```

**方式3：使用环境变量文件**
创建 `.env` 文件：
```
ANTHROPIC_API_KEY=your_api_key_here
OPENAI_API_KEY=your_api_key_here
```

### 注意事项
- AI分析为可选功能，不配置密钥也可正常使用基础功能
- 建议优先使用 Anthropic Claude API，效果更好

## 项目结构

```
register-scanner/
├── src/
│   ├── models/        # 数据模型
│   │   ├── report-record.js    # 上报记录模型
│   │   ├── metric-definition.js # 指标定义模型
│   │   └── finding.js          # 发现的效率问题模型
│   ├── rules/         # 检测规则
│   │   ├── duplicate-checker.js   # 重复上报检测
│   │   ├── logic-checker.js       # 逻辑矛盾检测
│   │   └── revisions-checker.js   # 频繁修改检测
│   ├── utils/         # 工具函数
│   │   └── excel-reader.js       # Excel读取工具
│   ├── services/      # 服务层
│   │   └── llm-service.js        # AI辅助分析服务
│   └── server.js      # 服务器入口
├── public/            # 前端静态文件
│   ├── index.html     # Vue3入口
│   ├── styles.css     # 样式文件
│   └── js/
│       └── app.js     # 应用代码
├── data/              # 示例数据
├── docs/              # 文档
├── package.json
└── README.md
```

## 数据格式

支持上传 Excel (.xlsx) 或 CSV 文件，文件格式要求：

| 字段 | 说明 | 必填 |
|------|------|------|
| 科室 | 上报科室 | 是 |
| 指标名称 | 指标名称 | 是 |
| 周期 | 上报周期(如:2024-01) | 是 |
| 数值 | 上报数值 | 是 |
| 项目编码 | 项目编码 | 否 |

## API 文档

详见 [docs/api.md](docs/api.md)

### 主要接口
- `GET /api/health` - 健康检查
- `POST /api/upload/excel` - 上传Excel文件
- `POST /api/upload/csv` - 上传CSV文件
- `GET /api/upload/preview?uploadId=xxx` - 数据预览
- `POST /api/analyze` - 开始分析
- `GET /api/export/excel` - 导出Excel

## 使用文档

详见 [docs/README.md](docs/README.md)

## 开发

```bash
# 运行测试
npm test

# 运行lint
npm run lint

# 构建（如需要）
npm run build
```

## 贡献

欢迎提交 Issue 和 Pull Request！

## 许可证

MIT License - see LICENSE file for details.

## 支持作者

如果您觉得这个项目对您有帮助，欢迎打赏支持！

![Buy Me a Coffee](buymeacoffee.png)

**Buy me a coffee (crypto)**

| 币种 | 地址 |
|------|------|
| BTC | `bc1qc0f5tv577z7yt59tw8sqaq3tey98xehy32frzd` |
| ETH / USDT | `0x3b7b6c47491e4778157f0756102f134d05070704` |
| SOL | `6Xuk373zc6x6XWcAAuqvbWW92zabJdCmN3CSwpsVM6sd` |
