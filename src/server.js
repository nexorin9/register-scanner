/**
 * Register Scanner - GRA上报效率检查工具
 * Express服务器入口
 */

const express = require('express');
const path = require('path');
const fs = require('fs');
const fileUpload = require('express-fileupload');

// 导入路由模块
const uploadRoutes = require('./routes/upload');
const analyzeRoutes = require('./routes/analyze');
const exportRoutes = require('./routes/export');

// 创建Express应用
const app = express();

// 配置基本中间件
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// CORS配置
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }
  next();
});

// 静态文件服务
app.use(express.static(path.join(__dirname, '../public')));

// 文件上传中间件
app.use(fileUpload({
  createParentPath: true,
  limits: {
    fileSize: 50 * 1024 * 1024 // 50MB
  },
  abortOnLimit: true,
  responseOnLimit: '文件大小超过限制（50MB）'
}));

// 日志中间件
app.use((req, res, next) => {
  const timestamp = new Date().toISOString();
  const method = req.method;
  const url = req.url;
  const ip = req.ip || req.connection.remoteAddress;
  console.log(`[${timestamp}] ${method} ${url} from ${ip}`);
  next();
});

// 健康检查接口
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    service: 'register-scanner-api'
  });
});

// 路由定义
// 文件上传相关接口
app.use('/api/upload', uploadRoutes);

// 分析相关接口
app.use('/api/analyze', analyzeRoutes);

// 导出相关接口
app.use('/api/export', exportRoutes);

// 404错误处理
app.use((req, res) => {
  res.status(404).json({
    error: 'Not Found',
    message: `Route ${req.method} ${req.url} not found`,
    timestamp: new Date().toISOString()
  });
});

// 全局错误处理中间件
app.use((err, req, res, next) => {
  console.error(`[${new Date().toISOString()}] Error:`, err.message);
  console.error(err.stack);

  const statusCode = err.statusCode || err.status || 500;

  res.status(statusCode).json({
    error: err.name || 'Internal Server Error',
    message: err.message || 'An unexpected error occurred',
    timestamp: new Date().toISOString()
  });
});

// 启动服务器
const PORT = process.env.PORT || 3000;

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Register Scanner server running on port ${PORT}`);
    console.log(`Health check: http://localhost:${PORT}/api/health`);
  });
}

// 导出app供测试使用
module.exports = app;
