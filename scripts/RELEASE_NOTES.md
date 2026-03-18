# 发布说明 - Register Scanner v0.1.0

## 项目简介

**Register Scanner** - GRA系统上报效率检查工具

本工具用于检查GRA系统上报数据的效率问题，包括：
- 重复上报检测
- 逻辑矛盾检测
- 频繁修改检测

## 版本信息

- **版本**: v0.1.0
- **发布日期**: 2026-03-18
- **Node.js**: >= 16.x

## 新增功能

- Excel/CSV/JSON 数据导入
- 重复上报检测（科室、项目、时间窗口）
- 逻辑矛盾检测（跨周期、指标关系、同比/环比）
- 频繁修改检测（版本历史、修改次数）
- 效率报告生成和导出

## 安装

```bash
npm install
```

## 运行

```bash
# 开发模式（带热重载）
npm run dev

# 生产模式
npm start
```

访问 http://localhost:3000 查看界面。

## 构建发布包

### Linux/Mac
```bash
chmod +x scripts/build.sh
./scripts/build.sh
```

### Windows
```powershell
.\scripts\build.ps1
```

## 技术栈

- **后端**: Node.js + Express
- **前端**: Vue 3 + Element Plus (CDN)
- **数据处理**: ExcelJS + SheetJS

## 文件结构

```
register-scanner/
├── src/
│   ├── server.js           # Express服务器
│   ├── models/             # 数据模型
│   ├── rules/              # 检测规则
│   └── utils/              # 工具函数
├── public/
│   ├── index.html          # Vue入口
│   └── styles.css          # 样式文件
├── data/
│   └── sample-upload.*     # 示例数据
├── docs/
│   ├── getting-started.md
│   ├── data-format.md
│   ├── api.md
│   └── faq.md
├── tests/
│   ├── rules/              # 单元测试
│   └── integration/        # 集成测试
└── scripts/
    ├── build.sh            # Linux/Mac构建脚本
    ├── build.ps1           # Windows构建脚本
    └── create-sample-data.js
```

## 配置

复制 `.env.example` 到 `.env` 并根据需要修改：

```
PORT=3000
NODE_ENV=development
```

## API 文档

详见 `docs/api.md`

## 支持

- 查看 `docs/faq.md` 常见问题
- 提交 Issue:GitHub Issues

## 许可证

MIT