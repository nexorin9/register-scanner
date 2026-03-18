/**
 * 上传路由模块
 * 处理Excel文件上传和数据预览
 */

const express = require('express');
const router = express.Router();
const fs = require('fs');
const path = require('path');

const excelReader = require('../utils/excel-reader');

// 存储已上传的记录（内存中，实际应用应存数据库）
const uploadedRecords = new Map();

// 上传Excel文件
router.post('/excel', async (req, res) => {
  try {
    if (!req.files || !req.files.file) {
      return res.status(400).json({
        error: 'Bad Request',
        message: '未找到上传的文件',
        timestamp: new Date().toISOString()
      });
    }

    const file = req.files.file;
    const tempPath = file.tempFilePath;
    const filename = file.name;

    // 验证文件扩展名
    const ext = path.extname(filename).toLowerCase();
    if (!['.xlsx', '.xls', '.csv', '.json'].includes(ext)) {
      return res.status(400).json({
        error: 'Bad Request',
        message: `不支持的文件格式: ${ext}，支持的格式: .xlsx, .xls, .csv, .json`,
        timestamp: new Date().toISOString()
      });
    }

    // 读取文件
    const records = await excelReader.importDataFile(tempPath);

    // 生成唯一的上传ID
    const uploadId = `UPLOAD-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    uploadedRecords.set(uploadId, {
      filename,
      records,
      uploadTime: new Date().toISOString()
    });

    // 清理临时文件
    fs.unlink(tempPath, () => {});

    res.json({
      success: true,
      uploadId,
      filename,
      recordCount: records.length,
      uploadTime: new Date().toISOString(),
      preview: {
        total: records.length,
        departments: [...new Set(records.map(r => r.department))].slice(0, 5),
        metrics: [...new Set(records.map(r => r.metricName))].slice(0, 5)
      }
    });
  } catch (error) {
    console.error('Excel上传错误:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error.message || '文件上传处理失败',
      timestamp: new Date().toISOString()
    });
  }
});

// CSV上传
router.post('/csv', async (req, res) => {
  try {
    if (!req.files || !req.files.file) {
      return res.status(400).json({
        error: 'Bad Request',
        message: '未找到上传的文件',
        timestamp: new Date().toISOString()
      });
    }

    const file = req.files.file;
    const tempPath = file.tempFilePath;
    const filename = file.name;

    // 验证文件扩展名
    const ext = path.extname(filename).toLowerCase();
    if (ext !== '.csv') {
      return res.status(400).json({
        error: 'Bad Request',
        message: `不支持的文件格式: ${ext}，支持的格式: .csv`,
        timestamp: new Date().toISOString()
      });
    }

    // 读取CSV文件
    const records = await excelReader.importDataFile(tempPath);

    // 生成唯一的上传ID
    const uploadId = `UPLOAD-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    uploadedRecords.set(uploadId, {
      filename,
      records,
      uploadTime: new Date().toISOString()
    });

    // 清理临时文件
    fs.unlink(tempPath, () => {});

    res.json({
      success: true,
      uploadId,
      filename,
      recordCount: records.length,
      uploadTime: new Date().toISOString(),
      preview: {
        total: records.length,
        departments: [...new Set(records.map(r => r.department))].slice(0, 5),
        metrics: [...new Set(records.map(r => r.metricName))].slice(0, 5)
      }
    });
  } catch (error) {
    console.error('CSV上传错误:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error.message || 'CSV文件上传处理失败',
      timestamp: new Date().toISOString()
    });
  }
});

// 上传JSON文件
router.post('/json', async (req, res) => {
  try {
    if (!req.files || !req.files.file) {
      return res.status(400).json({
        error: 'Bad Request',
        message: '未找到上传的文件',
        timestamp: new Date().toISOString()
      });
    }

    const file = req.files.file;
    const tempPath = file.tempFilePath;
    const filename = file.name;

    // 验证文件扩展名
    const ext = path.extname(filename).toLowerCase();
    if (ext !== '.json') {
      return res.status(400).json({
        error: 'Bad Request',
        message: `不支持的文件格式: ${ext}，支持的格式: .json`,
        timestamp: new Date().toISOString()
      });
    }

    // 读取JSON文件
    const records = await excelReader.importDataFile(tempPath);

    // 生成唯一的上传ID
    const uploadId = `UPLOAD-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    uploadedRecords.set(uploadId, {
      filename,
      records,
      uploadTime: new Date().toISOString()
    });

    // 清理临时文件
    fs.unlink(tempPath, () => {});

    res.json({
      success: true,
      uploadId,
      filename,
      recordCount: records.length,
      uploadTime: new Date().toISOString(),
      preview: {
        total: records.length,
        departments: [...new Set(records.map(r => r.department))].slice(0, 5),
        metrics: [...new Set(records.map(r => r.metricName))].slice(0, 5)
      }
    });
  } catch (error) {
    console.error('JSON上传错误:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error.message || 'JSON文件上传处理失败',
      timestamp: new Date().toISOString()
    });
  }
});

// 数据预览
router.get('/preview', async (req, res) => {
  try {
    const { uploadId, limit = 5 } = req.query;

    if (!uploadId) {
      return res.status(400).json({
        error: 'Bad Request',
        message: '缺少 uploadId 参数',
        timestamp: new Date().toISOString()
      });
    }

    const upload = uploadedRecords.get(uploadId);

    if (!upload) {
      return res.status(404).json({
        error: 'Not Found',
        message: '上传记录不存在',
        timestamp: new Date().toISOString()
      });
    }

    const records = upload.records;
    const previewRecords = records.slice(0, parseInt(limit));

    res.json({
      success: true,
      uploadId,
      filename: upload.filename,
      recordCount: records.length,
      preview: {
        total: records.length,
        rows: previewRecords.map(r => ({
          id: r.id,
          period: r.period,
          department: r.department,
          metricName: r.metricName,
          value: r.value,
          version: r.version
        }))
      }
    });
  } catch (error) {
    console.error('预览错误:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error.message || '预览数据获取失败',
      timestamp: new Date().toISOString()
    });
  }
});

// 获取所有上传历史
router.get('/history', (req, res) => {
  const history = Array.from(uploadedRecords.entries()).map(([id, data]) => ({
    uploadId: id,
    filename: data.filename,
    recordCount: data.records.length,
    uploadTime: data.uploadTime
  })).reverse();

  res.json({
    success: true,
    history,
    totalCount: history.length
  });
});

// 删除上传记录
router.delete('/:uploadId', (req, res) => {
  const { uploadId } = req.params;

  if (uploadedRecords.has(uploadId)) {
    uploadedRecords.delete(uploadId);
    res.json({
      success: true,
      message: '上传记录已删除',
      uploadId
    });
  } else {
    res.status(404).json({
      error: 'Not Found',
      message: '上传记录不存在',
      uploadId
    });
  }
});

module.exports = router;
