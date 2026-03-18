# 常见问题

## 安装和启动

### Q: npm install 失败

**问题**: 安装依赖时出现错误

**解决方案**:

1. 检查 Node.js 版本（需要 18+）
   ```bash
   node --version
   ```

2. 清理 npm 缓存
   ```bash
   npm cache clean --force
   rm -rf node_modules package-lock.json
   npm install
   ```

3. 如果在公司网络，配置代理
   ```bash
   npm config set proxy http://proxy.example.com:8080
   npm config set registry https://registry.npmmirror.com
   ```

### Q: 服务器启动失败

**问题**: `Error: Cannot find module 'express'`

**解决方案**:

```bash
npm install
```

### Q: 端口已被占用

**问题**: `EADDRINUSE: address already in use :::3000`

**解决方案**:

```bash
# Windows
netstat -ano | findstr :3000
taskkill /PID <pid> /F

# Linux/Mac
lsof -i :3000
kill -9 <pid>

# 或修改端口
PORT=3001 npm run dev
```

---

## 使用问题

### Q: 上传文件失败

**可能原因**:

1. 文件过大（超过50MB）
2. 文件格式不正确
3. 浏览器缓存问题

**解决方案**:

1. 检查文件大小
2. 确认文件格式（.xlsx, .xls, .csv, .json）
3. 清除浏览器缓存后重试

### Q: 分析结果为空

**可能原因**:

1. 数据格式不正确
2. 必填字段缺失
3. 数据量过少

**解决方案**:

1. 检查数据格式是否符合 [数据格式说明](./data-format.md)
2. 确认包含必要字段：科室、指标名称、周期、数值
3. 确保数据量足够（建议至少20条记录）

### Q: 效率评分如何计算

效率评分基于以下因素：

| 因素 | 权重 | 说明 |
|------|------|------|
| 重复上报次数 | 30% | 同一指标连续多期数值不变 |
| 逻辑矛盾次数 | 30% | 指标间逻辑关系错误 |
| 频繁修改次数 | 25% | 同一数据修改超过阈值 |
| 异常波动次数 | 15% | 数值增长/下降超过阈值 |

评分范围：0-100分，分数越高表示效率越好。

### Q: AI辅助分析不工作

**说明**: AI分析为可选功能，需要配置 API 密钥才会启用。

**配置方法**:

1. 创建 `.env` 文件
2. 添加以下内容：

```bash
ANTHROPIC_API_KEY=your_api_key_here
# 或
OPENAI_API_KEY=your_api_key_here
```

3. 重启服务器

查看 [README](../README.md#ai辅助分析) 了解详细配置方法。

---

## 数据问题

### Q: 如何理解"重复上报"

重复上报指同一科室的同一指标在连续多个周期内数值几乎不变，可能表示：

- 数据录入错误（未更新）
- 系统导出问题（数据未重新计算）
- 业务真实稳定（需要人工核实）

**检测参数**（可在 API 中调整）:

- `periodThreshold`: 连续上报期数阈值（默认3期）
- `valueThreshold`: 数值变化阈值（默认1%）

### Q: 逻辑矛盾有哪些类型

系统检测以下逻辑矛盾：

1. **总收入逻辑**: 总收入 ≠ 门诊收入 + 住院收入
2. **异常波动**: 单期增长/下降超过100%
3. **负值异常**: 收入类指标出现负值

### Q: 版本号的作用

版本号用于追踪数据修改历史：

- 每次修改数据，版本号应 +1
- 系统通过版本号识别频繁修改行为
- 建议版本号连续递增

---

## 技术问题

### Q: 如何运行测试

```bash
# 运行所有测试
npm test

# 运行特定测试文件
npm test tests/rules/duplicate-checker.test.js

# 生成覆盖率报告
npm test -- --coverage
```

### Q: 如何进行代码检查

```bash
npm run lint
```

### Q: 如何查看日志

服务器运行时会输出日志到控制台，包含：

- 请求时间
- HTTP 方法和路径
- 客户端 IP
- 错误详情

生产环境建议重定向日志到文件：

```bash
npm run dev > logs/app.log 2>&1 &
```

---

## 联系方式

如有问题，请通过以下方式联系：

- 提交 Issue: https://github.com/XUNHUAN-MED/register-scanner/issues
- 邮件: support@xh-med.com
