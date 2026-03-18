/**
 * Excel流式读取器 - 内存优化版本
 * 使用流式处理和批处理来处理大数据量
 */

const ExcelJS = require('exceljs');
const csvParser = require('csv-parser');
const fs = require('fs');
const path = require('path');
const ReportRecord = require('../models/report-record');

/**
 * 流式读取Excel文件（内存优化版本）
 * 使用 buffered read 实现流式处理
 * @param {string} filePath - Excel文件路径
 * @param {Object} options - 选项
 * @param {number} options.batchSize - 批处理大小（默认1000）
 * @param {Function} options.onProgress - 进度回调
 * @returns {AsyncGenerator} ReportRecord 生成器
 */
async function* streamExcelFile(filePath, options = {}) {
  const batchSize = options.batchSize || 1000;

  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(filePath);

  const worksheet = workbook.worksheets[0];
  const totalRows = worksheet.rowCount;

  // 读取标题行
  const headerRow = worksheet.getRow(1);
  const headers = [];
  headerRow.eachCell((cell, colNumber) => {
    headers.push(cell.value ? cell.value.toString().trim() : `col${colNumber}`);
  });

  let batch = [];
  let processed = 0;

  // 逐行读取数据（ExcelJS 的 rowIterator 更省内存）
  for await (const row of worksheet.rowIterator) {
    // 跳过标题行
    if (row.num === 1) continue;

    const recordData = {};
    headers.forEach((header, index) => {
      const cell = row.getCell(index + 1);
      let value = cell.value;

      if (cell.type === ExcelJS.ValueType.Number) {
        value = Math.floor(value);
      } else if (cell.type === ExcelJS.ValueType.String) {
        value = value ? value.toString().trim() : '';
      } else if (cell.type === ExcelJS.ValueType.Date) {
        value = cell.date.toISOString().split('T')[0];
      }

      recordData[header] = value;
    });

    try {
      const record = new ReportRecord({
        id: recordData.id || `REC-${row.num}`,
        period: recordData.period || recordData['上报周期'],
        department: recordData.department || recordData['部门'] || recordData['科室'],
        departmentCode: recordData.departmentCode || recordData['部门编码'] || recordData['科室编码'],
        metricId: recordData.metricId || recordData['指标ID'] || recordData['指标ID'],
        metricName: recordData.metricName || recordData['指标名称'] || recordData['指标名'],
        projectCode: recordData.projectCode || recordData['项目编码'] || recordData['项目ID'],
        value: recordData.value ? parseFloat(recordData.value) : 0,
        timestamp: recordData.timestamp || recordData['上报时间'],
        version: recordData.version ? parseInt(recordData.version) || 1 : 1,
        status: recordData.status || recordData['状态'] || '已提交'
      });
      batch.push(record);
      processed++;

      if (batch.length >= batchSize) {
        yield batch;
        batch = [];
      }

      // 进度回调
      if (options.onProgress && processed % batchSize === 0) {
        options.onProgress(Math.min(100, (processed / totalRows) * 100), `已处理: ${processed} 行`);
      }
    } catch (error) {
      console.warn(`第 ${row.num} 行数据解析失败:`, error.message);
    }
  }

  // 处理剩余数据
  if (batch.length > 0) {
    yield batch;
  }

  workbook.spliceWorksheet(0); // 清理资源
}

/**
 * 批量读取Excel文件（逐批返回）
 * @param {string} filePath - Excel文件路径
 * @param {Object} options - 选项
 * @param {number} options.batchSize - 批处理大小（默认1000）
 * @param {Function} options.onProgress - 进度回调
 * @returns {Promise<Array>} 所有记录数组
 */
async function readExcelFileBatched(filePath, options = {}) {
  const allRecords = [];
  const batchSize = options.batchSize || 1000;

  for await (const batch of streamExcelFile(filePath, {
    batchSize,
    onProgress: options.onProgress
  })) {
    allRecords.push(...batch);
  }

  return allRecords;
}

/**
 * 读取Excel文件（原始版本，为兼容性保留）
 * @param {string} filePath - Excel文件路径
 * @returns {Promise<Array>} 上报记录数组
 */
async function readExcelFile(filePath) {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(filePath);

  const records = [];
  const worksheet = workbook.worksheets[0];

  const headerRow = worksheet.getRow(1);
  const headers = [];
  headerRow.eachCell((cell, colNumber) => {
    headers.push(cell.value ? cell.value.toString().trim() : `col${colNumber}`);
  });

  for (let rowNumber = 2; rowNumber <= worksheet.rowCount; rowNumber++) {
    const row = worksheet.getRow(rowNumber);
    const recordData = {};

    headers.forEach((header, index) => {
      const cell = row.getCell(index + 1);
      let value = cell.value;

      if (cell.type === ExcelJS.ValueType.Number) {
        value = Math.floor(value);
      } else if (cell.type === ExcelJS.ValueType.String) {
        value = value ? value.toString().trim() : '';
      } else if (cell.type === ExcelJS.ValueType.Date) {
        value = cell.date.toISOString().split('T')[0];
      }

      recordData[header] = value;
    });

    try {
      const record = new ReportRecord({
        id: recordData.id || `REC-${rowNumber}`,
        period: recordData.period || recordData['上报周期'],
        department: recordData.department || recordData['部门'] || recordData['科室'],
        departmentCode: recordData.departmentCode || recordData['部门编码'] || recordData['科室编码'],
        metricId: recordData.metricId || recordData['指标ID'] || recordData['指标ID'],
        metricName: recordData.metricName || recordData['指标名称'] || recordData['指标名'],
        projectCode: recordData.projectCode || recordData['项目编码'] || recordData['项目ID'],
        value: recordData.value ? parseFloat(recordData.value) : 0,
        timestamp: recordData.timestamp || recordData['上报时间'],
        version: recordData.version ? parseInt(recordData.version) : 1,
        status: recordData.status || recordData['状态'] || '已提交'
      });
      records.push(record);
    } catch (error) {
      console.warn(`第 ${rowNumber} 行数据解析失败:`, error.message);
    }
  }

  workbook.spliceWorksheet(0); // 清理资源
  return records;
}

/**
 * 流式CSV读取器（内存优化版本）
 * @param {string} filePath - CSV文件路径
 * @param {Object} options - 选项
 * @param {number} options.batchSize - 批处理大小（默认1000）
 * @param {Function} options.onProgress - 进度回调
 * @returns {AsyncGenerator} ReportRecord 生成器
 */
function* streamCsvFile(filePath, options = {}) {
  const batchSize = options.batchSize || 1000;
  let batch = [];
  let processed = 0;

  return new ReadableStream({
    start(controller) {
      fs.createReadStream(filePath)
        .pipe(csvParser())
        .on('headers', (headers) => {
          this.normalizedHeaders = headers.map(h => h.trim().toLowerCase());
        })
        .on('data', (row) => {
          try {
            const recordData = {};
            Object.keys(row).forEach(key => {
              const normalizedKey = key.trim().toLowerCase();
              const value = row[key] ? row[key].trim() : '';

              const fieldMap = {
                'id': 'id', '记录id': 'id',
                'period': 'period', '上报周期': 'period',
                'department': 'department', '部门': 'department', '科室': 'department',
                'departmentcode': 'departmentCode', '部门编码': 'departmentCode', '科室编码': 'departmentCode',
                'metricid': 'metricId', '指标id': 'metricId',
                'metricname': 'metricName', '指标名称': 'metricName', '指标名': 'metricName',
                'projectcode': 'projectCode', '项目编码': 'projectCode', '项目id': 'projectCode',
                'value': 'value', '数值': 'value',
                'timestamp': 'timestamp', '上报时间': 'timestamp',
                'version': 'version', '版本': 'version',
                'status': 'status', '状态': 'status'
              };

              const targetKey = fieldMap[normalizedKey];
              if (targetKey) {
                if (targetKey === 'value') {
                  recordData[targetKey] = parseFloat(value) || 0;
                } else if (targetKey === 'version') {
                  recordData[targetKey] = parseInt(value) || 1;
                } else {
                  recordData[targetKey] = value;
                }
              }
            });

            const record = new ReportRecord({
              id: recordData.id || `REC-${processed + 1}`,
              period: recordData.period,
              department: recordData.department,
              departmentCode: recordData.departmentCode,
              metricId: recordData.metricId,
              metricName: recordData.metricName,
              projectCode: recordData.projectCode,
              value: recordData.value,
              timestamp: recordData.timestamp,
              version: recordData.version,
              status: recordData.status || '已提交'
            });

            batch.push(record);
            processed++;

            if (batch.length >= batchSize) {
              controller.enqueue(batch);
              batch = [];
              if (options.onProgress) {
                options.onProgress(0, `已处理: ${processed} 行`);
              }
            }
          } catch (error) {
            console.warn(`第 ${processed + 1} 行数据解析失败:`, error.message);
          }
        })
        .on('end', () => {
          if (batch.length > 0) {
            controller.enqueue(batch);
          }
          controller.close();
        })
        .on('error', (error) => {
          controller.error(error);
        });
    }
  });
}

/**
 * 流式JSON读取器（内存优化版本）
 * @param {string} filePath - JSON文件路径
 * @param {Object} options - 选项
 * @param {number} options.batchSize - 批处理大小（默认1000）
 * @returns {AsyncGenerator} ReportRecord 生成器
 */
async function* streamJsonFile(filePath, options = {}) {
  const batchSize = options.batchSize || 1000;
  const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  let batch = [];
  let processed = 0;

  let recordsData = [];
  if (Array.isArray(data)) {
    recordsData = data;
  } else if (data.records && Array.isArray(data.records)) {
    recordsData = data.records;
  } else if (data.data && Array.isArray(data.data)) {
    recordsData = data.data;
  }

  for (const recordData of recordsData) {
    try {
      const record = new ReportRecord({
        id: recordData.id || `REC-${processed + 1}`,
        period: recordData.period,
        department: recordData.department,
        departmentCode: recordData.departmentCode,
        metricId: recordData.metricId,
        metricName: recordData.metricName,
        projectCode: recordData.projectCode,
        value: recordData.value,
        timestamp: recordData.timestamp,
        version: recordData.version || 1,
        status: recordData.status || '已提交'
      });
      batch.push(record);
      processed++;

      if (batch.length >= batchSize) {
        yield batch;
        batch = [];
      }
    } catch (error) {
      console.warn(`第 ${processed + 1} 行数据解析失败:`, error.message);
    }
  }

  if (batch.length > 0) {
    yield batch;
  }
}

/**
 * 通用流式读取接口
 * @param {string} filePath - 文件路径
 * @param {Object} options - 选项
 * @returns {AsyncGenerator} ReportRecord 生成器
 */
async function* streamDataFile(filePath, options = {}) {
  const ext = path.extname(filePath).toLowerCase();

  switch (ext) {
    case '.xlsx':
    case '.xls':
      yield* streamExcelFile(filePath, options);
      break;
    case '.csv':
      yield* streamCsvFile(filePath, options);
      break;
    case '.json':
      yield* streamJsonFile(filePath, options);
      break;
    default:
      throw new Error(`不支持的文件格式: ${ext}`);
  }
}

/**
 * 分批读取文件（返回批次数组）
 * @param {string} filePath - 文件路径
 * @param {Object} options - 选项
 * @param {number} options.batchSize - 批处理大小（默认1000）
 * @param {Function} options.onProgress - 进度回调
 * @returns {Promise<Array>} 批次数组，每个元素是一个记录数组
 */
async function readDataFileBatched(filePath, options = {}) {
  const batches = [];
  const batchSize = options.batchSize || 1000;

  for await (const batch of streamDataFile(filePath, {
    batchSize,
    onProgress: options.onProgress
  })) {
    batches.push(batch);
  }

  return batches;
}

/**
 * 缓存优化：简单的内存缓存
 */
class DataCache {
  constructor(maxSize = 10000) {
    this.maxSize = maxSize;
    this.cache = new Map();
  }

  /**
   * 获取缓存
   * @param {string} key - 缓存键
   * @returns {any} 缓存值
   */
  get(key) {
    if (!this.cache.has(key)) return null;

    // 移动到末尾（LRU）
    const value = this.cache.get(key);
    this.cache.delete(key);
    this.cache.set(key, value);
    return value;
  }

  /**
   * 设置缓存
   * @param {string} key - 缓存键
   * @param {any} value - 缓存值
   */
  set(key, value) {
    if (this.cache.has(key)) {
      this.cache.delete(key);
    } else if (this.cache.size >= this.maxSize) {
      // 移除最旧的项
      const oldestKey = this.cache.keys().next().value;
      this.cache.delete(oldestKey);
    }
    this.cache.set(key, value);
  }

  /**
   * 检查缓存是否存在
   * @param {string} key - 缓存键
   * @returns {boolean}
   */
  has(key) {
    return this.cache.has(key);
  }

  /**
   * 删除缓存
   * @param {string} key - 缓存键
   */
  delete(key) {
    this.cache.delete(key);
  }

  /**
   * 清空缓存
   */
  clear() {
    this.cache.clear();
  }

  /**
   * 获取缓存大小
   * @returns {number}
   */
  size() {
    return this.cache.size;
  }
}

/**
 * 处理大文件的内存优化统计
 */
class MemoryStats {
  constructor() {
    this.initialMemory = process.memoryUsage().heapUsed;
    this.currentMemory = this.initialMemory;
    this.peakMemory = this.initialMemory;
    this.recordsProcessed = 0;
  }

  /**
   * 更新内存统计
   * @param {number} recordsCount - 已处理记录数
   */
  update(recordsCount = 0) {
    const usage = process.memoryUsage();
    this.currentMemory = usage.heapUsed;
    this.peakMemory = Math.max(this.peakMemory, this.currentMemory);
    this.recordsProcessed = recordsCount;
  }

  /**
   * 获取统计信息
   * @returns {Object} 统计信息
   */
  getStats() {
    const usage = process.memoryUsage();
    return {
      recordsProcessed: this.recordsProcessed,
      heapUsed: Math.round(usage.heapUsed / 1024 / 1024), // MB
      heapTotal: Math.round(usage.heapTotal / 1024 / 1024), // MB
      peakMemoryMB: Math.round(this.peakMemory / 1024 / 1024),
      external: Math.round(usage.external / 1024 / 1024) // MB
    };
  }

  /**
   * 重置统计
   */
  reset() {
    this.initialMemory = process.memoryUsage().heapUsed;
    this.currentMemory = this.initialMemory;
    this.peakMemory = this.initialMemory;
    this.recordsProcessed = 0;
  }
}

module.exports = {
  readExcelFile,
  readExcelFileBatched,
  streamExcelFile,
  streamCsvFile,
  streamJsonFile,
  streamDataFile,
  readDataFileBatched,
  DataCache,
  MemoryStats
};
