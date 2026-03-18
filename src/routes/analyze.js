/**
 * 分析路由模块
 * 处理上报数据的重复上报、逻辑矛盾、频繁修改检测
 * 集成性能优化：批处理、进度追踪、缓存
 */

const express = require('express');
const router = express.Router();
const path = require('path');
const fs = require('fs');

const { BatchProcessor } = require('../utils/batch-processor');
const { ProgressTracker } = require('../utils/progress-tracker');
const {
  readExcelFileBatched,
  readExcelFile,
  streamExcelFile,
  readDataFileBatched
} = require('../utils/excel-reader-stream');
const {
  LRUCache,
  AnalysisCache,
  GroupedCache,
  MultiLevelCache
} = require('../utils/cache-manager');
const { detectAllDuplicates } = require('../rules/duplicate-checker');
const { detectAllLogicConflicts } = require('../rules/logic-checker');
const { detectFrequentRevisions } = require('../rules/revisions-checker');

// 全局缓存（开发环境使用，生产环境建议使用外部缓存）
const globalCache = new MultiLevelCache({ l1Size: 5000, l2Size: 20000 });
const groupedCache = new GroupedCache();
const analysisCache = new AnalysisCache();

// 临时存储上传的数据（生产环境应使用数据库）
const uploadStore = new Map();

/**
 * 批量分析记录
 * @param {Array} records - 上报记录数组
 * @param {Object} progressTracker - 进度追踪器
 * @returns {Promise<Object>} 分析结果
 */
async function batchAnalyzeRecords(records, progressTracker) {
  const total = records.length;
  const findings = [];

  // 初始化进度追踪
  progressTracker.start();
  progressTracker.totalSteps = 3; // 三步检测

  // 分组缓存
  const departmentMetrics = new Map();
  const projectRecords = new Map();

  // 第一步：按维度分组
  progressTracker.update(1, '正在分组数据...');
  for (const record of records) {
    // 按部门-指标分组
    const dmKey = `${record.departmentCode}-${record.metricId}`;
    if (!departmentMetrics.has(dmKey)) {
      departmentMetrics.set(dmKey, []);
    }
    departmentMetrics.get(dmKey).push(record);

    // 按项目分组
    if (!projectRecords.has(record.projectCode)) {
      projectRecords.set(record.projectCode, []);
    }
    projectRecords.get(record.projectCode).push(record);
  }

  // 第二步：重复检测
  progressTracker.update(2, '正在检测重复上报...');
  const duplicateFindings = detectAllDuplicates(records);
  findings.push(...duplicateFindings);
  progressTracker.update(2, `重复检测完成: 发现 ${duplicateFindings.length} 个问题`);

  // 第三步：逻辑矛盾检测
  progressTracker.update(3, '正在检测逻辑矛盾...');
  const logicFindings = detectAllLogicConflicts(records, []);
  findings.push(...logicFindings);
  progressTracker.update(3, `逻辑检测完成: 发现 ${logicFindings.length} 个问题`);

  // 第四步：频繁修改检测
  progressTracker.update(4, '正在检测频繁修改...');
  const revisionFindings = detectFrequentRevisions(records);
  findings.push(...revisionFindings);
  progressTracker.complete(`分析完成: 总计发现 ${findings.length} 个效率问题`);

  return {
    findings,
    statistics: {
      totalRecords: records.length,
      duplicateCount: duplicateFindings.length,
      logicCount: logicFindings.length,
      revisionCount: revisionFindings.length,
      departmentCount: departmentMetrics.size,
      projectCount: projectRecords.size
    }
  };
}

/**
 * 大文件分批分析
 * @param {Array} records - 上报记录数组
 * @param {Object} options - 选项
 * @returns {Promise<Object>} 分析结果
 */
async function analyzeWithBatching(records, options = {}) {
  const batchSize = options.batchSize || 1000;
  const total = records.length;

  const allFindings = [];
  const statistics = {
    totalRecords: total,
    duplicateCount: 0,
    logicCount: 0,
    revisionCount: 0,
    departmentCount: 0,
    projectCount: 0
  };

  // 使用批处理器
  const processor = new BatchProcessor({
    batchSize: Math.min(batchSize, 1000),
    processor: async (batch, index) => {
      // 对每批数据进行分析
      const findings = detectAllDuplicates(batch);
      allFindings.push(...findings);

      // 更新进度
      if (options.onProgress) {
        const percentage = ((index + 1) * batchSize / total) * 100;
        options.onProgress(Math.min(100, percentage), `分析进度: ${Math.min(100, percentage).toFixed(1)}%`);
      }

      return { count: batch.length };
    },
    onProgress: (totalProcessed, processed, percentage) => {
      if (options.onProgress) {
        options.onProgress(percentage, `处理进度: ${percentage.toFixed(1)}%`);
      }
    }
  });

  await processor.process(records);

  // 合并统计
  statistics.duplicateCount = allFindings.length;

  return { findings: allFindings, statistics };
}

/**
 * API: 开始分析
 */
router.post('/', async (req, res) => {
  try {
    const { uploadId, filePath, batchSize = 1000 } = req.body;

    // 获取数据
    let records = [];
    let dataSource = '';

    // 如果没有提供 uploadId 和 filePath，返回空结果
    if (!uploadId && !filePath) {
      return res.json({
        uploadId: `ANALYZED-${Date.now()}`,
        dataSource: 'empty',
        recordCount: 0,
        findings: [],
        statistics: {
          totalRecords: 0,
          duplicateCount: 0,
          logicCount: 0,
          revisionCount: 0
        },
        message: '无数据可分析'
      });
    }

    if (filePath) {
      // 从文件读取
      const ext = path.extname(filePath).toLowerCase();
      dataSource = `file:${path.basename(filePath)}`;

      if (ext === '.xlsx' || ext === '.xls') {
        // 对于大文件使用分批读取
        const stats = fs.statSync(filePath);
        const isLargeFile = stats.size > 10 * 1024 * 1024; // 10MB

        if (isLargeFile) {
          const batches = await readDataFileBatched(filePath, {
            batchSize: 1000,
            onProgress: (percentage, message) => {
              console.log(`读取进度: ${percentage.toFixed(1)}% - ${message}`);
            }
          });
          records = batches.flat();
        } else {
          records = await readExcelFile(filePath);
        }
      } else {
        // 其他格式
        const batches = await readDataFileBatched(filePath, { batchSize: 1000 });
        records = batches.flat();
      }
    } else if (uploadId) {
      // 从上传存储读取
      const stored = uploadStore.get(uploadId);
      // 如果找不到存储，返回空结果而不是错误
      if (!stored) {
        return res.json({
          uploadId,
          dataSource: `upload:${uploadId}`,
          recordCount: 0,
          findings: [],
          statistics: {
            totalRecords: 0,
            duplicateCount: 0,
            logicCount: 0,
            revisionCount: 0
          },
          message: 'Upload not found or no data available'
        });
      }
      records = stored.records;
      dataSource = `upload:${uploadId}`;
    }

    if (records.length === 0) {
      return res.json({
        uploadId: uploadId || `ANALYZED-${Date.now()}`,
        dataSource,
        recordCount: 0,
        findings: [],
        statistics: {
          totalRecords: 0,
          duplicateCount: 0,
          logicCount: 0,
          revisionCount: 0
        }
      });
    }

    // 创建进度追踪器
    const progressTracker = new ProgressTracker({
      taskName: `分析 ${dataSource}`,
      totalSteps: Math.ceil(records.length / batchSize) + 5,
      onProgress: (percentage, message) => {
        console.log(`[${percentage.toFixed(1)}%] ${message}`);
      }
    });

    // 执行分析
    let result;
    if (records.length > 5000) {
      result = await analyzeWithBatching(records, {
        batchSize,
        onProgress: (percentage, message) => {
          progressTracker.update(Math.ceil((percentage / 100) * progressTracker.totalSteps), message);
        }
      });
    } else {
      result = await batchAnalyzeRecords(records, progressTracker);
    }

    // 存储分析结果
    const resultId = `RESULT-${uploadId || Date.now()}`;
    uploadStore.set(resultId, {
      records,
      findings: result.findings,
      statistics: result.statistics,
      createdAt: Date.now()
    });

    // 更新统计缓存
    globalCache.set(`stats:${resultId}`, result.statistics);

    res.json({
      resultId,
      uploadId: uploadId || resultId,
      dataSource,
      recordCount: result.statistics.totalRecords,
      findings: result.findings,
      statistics: result.statistics,
      cacheStats: globalCache.getStats()
    });

  } catch (error) {
    console.error('分析错误:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error.message,
      timestamp: new Date().toISOString()
    });
  }
});

/**
 * API: 获取分析结果
 */
router.get('/results', async (req, res) => {
  try {
    const { resultId, uploadId } = req.query;

    let stored;
    if (resultId) {
      stored = uploadStore.get(resultId);
    } else if (uploadId) {
      stored = uploadStore.get(uploadId);
    }

    // 如果没有找到结果，返回空数组
    if (!stored) {
      return res.json([]);
    }

    // 获取缓存的统计信息
    const cacheStats = globalCache.getStats();

    res.json({
      resultId: uploadId,
      recordCount: stored.records.length,
      findings: stored.findings,
      statistics: stored.statistics,
      cacheStats,
      createdAt: stored.createdAt
    });

  } catch (error) {
    console.error('获取结果错误:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error.message
    });
  }
});

/**
 * API: 获取发现详情
 */
router.get('/findings/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { resultId } = req.query;

    const stored = uploadStore.get(resultId);

    // 如果没有找到存储或没有 findings，返回默认消息
    if (!stored || !stored.findings) {
      return res.json({
        id,
        message: 'Finding not found in stored results',
        found: false
      });
    }

    const finding = stored.findings.find(f => f.id === id || f.findingId === id);
    if (!finding) {
      return res.json({
        id,
        message: 'Finding not found',
        found: false
      });
    }

    res.json(finding);

  } catch (error) {
    console.error('获取详情错误:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error.message
    });
  }
});

/**
 * API: 批量分析（流式）
 */
router.post('/analyze-stream', async (req, res) => {
  try {
    const { filePath, batchSize = 1000 } = req.body;

    if (!filePath) {
      return res.status(400).json({
        error: 'Bad Request',
        message: '必须提供 filePath'
      });
    }

    // 设置响应头
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('X-Content-Type-Options', 'nosniff');

    // 返回处理状态
    res.write(JSON.stringify({
      status: 'started',
      message: '开始流式处理文件',
      timestamp: new Date().toISOString()
    }) + '\n');

    let totalRecords = 0;
    let totalFindings = 0;
    let processedBatches = 0;

    // 流式读取和分析
    for await (const batch of streamExcelFile(filePath, { batchSize })) {
      totalRecords += batch.length;
      processedBatches++;

      // 简单的重复检测
      const findings = detectAllDuplicates(batch);
      totalFindings += findings.length;

      // 实时发送进度
      res.write(JSON.stringify({
        status: 'processing',
        batch: processedBatches,
        batchRecords: batch.length,
        totalRecords,
        totalFindings,
        findings: findings.slice(0, 5) // 只发送前5个发现
      }) + '\n');
    }

    res.write(JSON.stringify({
      status: 'completed',
      totalRecords,
      totalBatches: processedBatches,
      totalFindings,
      summary: {
        duplicateCount: totalFindings,
        logicCount: 0, // 流式模式下简化处理
        revisionCount: 0
      }
    }) + '\n');

    res.end();

  } catch (error) {
    console.error('流式分析错误:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error.message
    });
  }
});

module.exports = router;
