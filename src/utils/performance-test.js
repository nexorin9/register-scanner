/**
 * 性能测试工具
 * 用于测试大数据量处理的性能
 */

const path = require('path');
const fs = require('fs');
const { performance, PerformanceObserver } = require('perf_hooks');

const { BatchProcessor, streamProcess } = require('./batch-processor');
const { ProgressTracker } = require('./progress-tracker');
const {
  readExcelFile,
  readExcelFileBatched,
  streamExcelFile,
  readDataFileBatched,
  DataCache,
  MemoryStats
} = require('./excel-reader-stream');
const {
  LRUCache,
  MultiLevelCache,
  AnalysisCache,
  GroupedCache
} = require('./cache-manager');

/**
 * 性能测试结果
 */
class PerformanceResult {
  constructor(name) {
    this.name = name;
    this.startTime = null;
    this.endTime = null;
    this.duration = 0;
    this.itemsProcessed = 0;
    this.itemsPerSecond = 0;
    this.memoryBefore = null;
    this.memoryAfter = null;
    this.memoryDelta = 0;
  }

  start() {
    this.startTime = performance.now();
    this.memoryBefore = process.memoryUsage().heapUsed;
  }

  end(itemsProcessed = 0) {
    this.endTime = performance.now();
    this.duration = this.endTime - this.startTime;
    this.itemsProcessed = itemsProcessed;
    this.itemsPerSecond = itemsProcessed / (this.duration / 1000);
    this.memoryAfter = process.memoryUsage().heapUsed;
    this.memoryDelta = this.memoryAfter - this.memoryBefore;
  }

  getResults() {
    return {
      name: this.name,
      durationMs: Math.round(this.duration * 100) / 100,
      itemsProcessed: this.itemsProcessed,
      itemsPerSecond: Math.round(this.itemsPerSecond * 100) / 100,
      memoryBeforeMB: Math.round(this.memoryBefore / 1024 / 1024),
      memoryAfterMB: Math.round(this.memoryAfter / 1024 / 1024),
      memoryDeltaMB: Math.round(this.memoryDelta / 1024 / 1024)
    };
  }

  print() {
    const r = this.getResults();
    console.log(`\n${'='.repeat(50)}`);
    console.log(`测试: ${r.name}`);
    console.log(`${'='.repeat(50)}`);
    console.log(`耗时: ${r.durationMs} ms`);
    console.log(`处理记录数: ${r.itemsProcessed.toLocaleString()}`);
    console.log(`处理速度: ${r.itemsPerSecond.toLocaleString()} 条/秒`);
    console.log(`内存使用: ${r.memoryBeforeMB} -> ${r.memoryAfterMB} MB (变化: ${r.memoryDeltaMB} MB)`);
    console.log(`${'='.repeat(50)}\n`);
  }
}

/**
 * 性能测试器
 */
class PerformanceTester {
  constructor() {
    this.results = [];
    this.memoryStats = new MemoryStats();
  }

  /**
   * 测试Excel文件读取性能
   * @param {string} filePath - 文件路径
   * @param {Object} options - 选项
   * @returns {Promise<PerformanceResult>}
   */
  async testExcelRead(filePath, options = {}) {
    const result = new PerformanceResult(`Excel读取: ${path.basename(filePath)}`);
    result.start();

    const records = await readExcelFile(filePath);
    result.end(records.length);

    this.memoryStats.update(records.length);
    this.results.push(result);

    return result;
  }

  /**
   * 测试流式Excel读取性能
   * @param {string} filePath - 文件路径
   * @param {Object} options - 选项
   * @returns {Promise<PerformanceResult>}
   */
  async testExcelStreamReader(filePath, options = {}) {
    const result = new PerformanceResult(`流式Excel读取: ${path.basename(filePath)}`);
    result.start();

    let count = 0;
    for await (const batch of streamExcelFile(filePath, {
      batchSize: options.batchSize || 1000
    })) {
      count += batch.length;
    }

    result.end(count);
    this.memoryStats.update(count);
    this.results.push(result);

    return result;
  }

  /**
   * 测试批处理性能
   * @param {Array} data - 数据数组
   * @param {Object} options - 选项
   * @returns {Promise<PerformanceResult>}
   */
  async testBatchProcessor(data, options = {}) {
    const result = new PerformanceResult(`批处理: ${data.length.toLocaleString()} 条数据`);
    result.start();

    const processor = new BatchProcessor({
      batchSize: options.batchSize || 1000,
      processor: (item) => item, // 空操作
      onProgress: (total, processed, percentage) => {
        if (processed % (options.batchSize * 10) === 0) {
          console.log(`进度: ${percentage.toFixed(2)}%`);
        }
      }
    });

    await processor.process(data);
    result.end(data.length);

    this.memoryStats.update(data.length);
    this.results.push(result);

    return result;
  }

  /**
   * 测试缓存性能
   * @param {number} itemCount - 项目数量
   * @param {Object} options - 选项
   * @returns {Promise<PerformanceResult>}
   */
  async testCachePerformance(itemCount = 10000, options = {}) {
    const result = new PerformanceResult(`缓存性能: ${itemCount.toLocaleString()} 个项目`);
    result.start();

    const cache = new LRUCache(options.cacheSize || 1000);

    // 写入测试
    for (let i = 0; i < itemCount; i++) {
      cache.set(`key-${i}`, { data: 'x'.repeat(100), index: i });
    }

    // 读取测试
    let hits = 0;
    for (let i = 0; i < itemCount; i++) {
      if (cache.get(`key-${i}`)) {
        hits++;
      }
    }

    result.end(itemCount);
    result.hits = hits;

    this.results.push(result);

    return result;
  }

  /**
   * 测试数据分析性能
   * @param {Array} records - 记录数组
   * @param {Object} options - 选项
   * @returns {Promise<PerformanceResult>}
   */
  async testAnalysisPerformance(records, options = {}) {
    const result = new PerformanceResult(`数据分析: ${records.length.toLocaleString()} 条记录`);
    result.start();

    // 模拟分组操作
    const grouped = new GroupedCache();
    const cache = new AnalysisCache();

    // 按科室和指标分组
    const departmentMetrics = new Map();

    for (const record of records) {
      const key = `${record.departmentCode}-${record.metricId}`;
      if (!departmentMetrics.has(key)) {
        departmentMetrics.set(key, []);
      }
      departmentMetrics.get(key).push(record);

      // 缓存检测（模拟）
      const cacheKey = `duplicate:${key}:${record.period}`;
      if (!cache.get(cacheKey)) {
        // 执行检测逻辑（模拟）
        cache.set(cacheKey, { isDuplicate: false });
      }
    }

    result.end(records.length);

    this.results.push(result);

    return result;
  }

  /**
   * 打印所有测试结果
   */
  printSummary() {
    console.log('\n' + '='.repeat(70));
    console.log('性能测试汇总');
    console.log('='.repeat(70));

    for (const result of this.results) {
      const r = result.getResults();
      console.log(`\n${r.name}`);
      console.log(`  耗时: ${r.durationMs} ms`);
      console.log(`  速度: ${r.itemsPerSecond.toLocaleString()} 条/秒`);
      console.log(`  内存: ${r.memoryBeforeMB} -> ${r.memoryAfterMB} MB`);
    }

    console.log('\n' + '='.repeat(70));
  }

  /**
   * 重置测试器
   */
  reset() {
    this.results = [];
    this.memoryStats.reset();
  }
}

/**
 * 生成大数据量测试数据
 */
class TestDataGenerator {
  constructor() {
    this.departments = [
      '内科', '外科', '妇产科', '儿科', '急诊科', '重症医学科',
      '感染科', '肿瘤科', '神经内科', '心血管内科', '呼吸内科',
      '消化内科', '肾内科', '内分泌科', '血液科', '风湿免疫科',
      '眼科', '耳鼻喉科', '口腔科', '皮肤科', '精神科'
    ];

    this.metrics = [
      { id: 'M001', name: '门诊人次', type: 'count' },
      { id: 'M002', name: '住院人次', type: 'count' },
      { id: 'M003', name: '手术台次', type: 'count' },
      { id: 'M004', name: '平均住院日', type: 'ratio' },
      { id: 'M005', name: '治愈率', type: 'percentage' },
      { id: 'M006', name: '死亡率', type: 'percentage' },
      { id: 'M007', name: '床位使用率', type: 'percentage' },
      { id: 'M008', name: '平均医疗费用', type: 'amount' },
      { id: 'M009', name: '药品占比', type: 'percentage' },
      { id: 'M010', name: '检查阳性率', type: 'percentage' }
    ];

    this.periods = [
      '2024-01', '2024-02', '2024-03', '2024-04', '2024-05', '2024-06',
      '2024-07', '2024-08', '2024-09', '2024-10', '2024-11', '2024-12',
      '2025-01', '2025-02', '2025-03', '2025-04', '2025-05', '2025-06'
    ];
  }

  /**
   * 生成单条记录
   * @param {number} index - 记录索引
   * @returns {Object} 记录
   */
  generateRecord(index) {
    const department = this.departments[index % this.departments.length];
    const metric = this.metrics[index % this.metrics.length];
    const period = this.periods[Math.floor(index / this.departments.length) % this.periods.length];

    // 生成合理的数值
    let value = 0;
    if (metric.type === 'count') {
      value = Math.floor(Math.random() * 1000) + 100;
    } else if (metric.type === 'amount') {
      value = Math.floor(Math.random() * 10000) + 1000;
    } else {
      value = Math.floor(Math.random() * 100);
    }

    // 生成重复数据（用于测试重复检测）
    const isDuplicate = Math.random() < 0.1; // 10% 概率生成重复数据

    return {
      id: `REC-${index}-${Date.now()}`,
      period: isDuplicate ? period : this.periods[(Math.floor(index / 5) % this.periods.length)],
      department,
      departmentCode: `DEPT-${String(index % this.departments.length).padStart(3, '0')}`,
      metricId: metric.id,
      metricName: metric.name,
      projectCode: `PROJ-${String(Math.floor(index / 100) % 50).padStart(3, '0')}`,
      value,
      timestamp: new Date().toISOString(),
      version: Math.floor(Math.random() * 5) + 1,
      status: Math.random() < 0.8 ? '已提交' : '待审核'
    };
  }

  /**
   * 生成指定数量的记录
   * @param {number} count - 记录数量
   * @returns {Array} 记录数组
   */
  generateRecords(count) {
    const records = [];
    for (let i = 0; i < count; i++) {
      records.push(this.generateRecord(i));
    }
    return records;
  }

  /**
   * 生成CSV文件
   * @param {string} filePath - 文件路径
   * @param {number} count - 记录数量
   * @returns {Promise<void>}
   */
  async generateCsvFile(filePath, count) {
    const records = this.generateRecords(count);

    // 构建CSV
    const headers = ['id', 'period', 'department', 'departmentCode', 'metricId', 'metricName', 'projectCode', 'value', 'timestamp', 'version', 'status'];
    const rows = [headers.join(',')];

    for (const record of records) {
      const row = headers.map(h => `"${record[h]}"`).join(',');
      rows.push(row);
    }

    await fs.promises.writeFile(filePath, rows.join('\n'), 'utf8');
    console.log(`已生成CSV文件: ${filePath} (${count.toLocaleString()} 条记录)`);
  }

  /**
   * 生成Excel文件
   * @param {string} filePath - 文件路径
   * @param {number} count - 记录数量
   * @returns {Promise<void>}
   */
  async generateExcelFile(filePath, count) {
    const ExcelJS = require('exceljs');

    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('上报数据');

    // 添加标题行
    const headers = ['ID', '上报周期', '部门', '部门编码', '指标ID', '指标名称', '项目编码', '数值', '上报时间', '版本', '状态'];
    worksheet.addRow(headers);

    // 添加数据行
    const records = this.generateRecords(count);
    for (const record of records) {
      worksheet.addRow([
        record.id,
        record.period,
        record.department,
        record.departmentCode,
        record.metricId,
        record.metricName,
        record.projectCode,
        record.value,
        record.timestamp,
        record.version,
        record.status
      ]);
    }

    await workbook.xlsx.writeFile(filePath);
    console.log(`已生成Excel文件: ${filePath} (${count.toLocaleString()} 条记录)`);
  }

  /**
   * 生成JSON文件
   * @param {string} filePath - 文件路径
   * @param {number} count - 记录数量
   * @returns {Promise<void>}
   */
  async generateJsonFile(filePath, count) {
    const records = this.generateRecords(count);
    const data = { records, generatedAt: new Date().toISOString() };

    await fs.promises.writeFile(filePath, JSON.stringify(data, null, 2), 'utf8');
    console.log(`已生成JSON文件: ${filePath} (${count.toLocaleString()} 条记录)`);
  }
}

/**
 * 运行所有性能测试
 */
async function runAllTests() {
  const tester = new PerformanceTester();
  const generator = new TestDataGenerator();

  console.log('开始性能测试...\n');

  // 生成测试文件
  const testDir = path.join(__dirname, '../../data');
  await fs.promises.mkdir(testDir, { recursive: true });

  const testFile = path.join(testDir, 'performance-test.xlsx');
  await generator.generateExcelFile(testFile, 50000); // 5万条记录

  // 测试1: Excel读取性能
  console.log('\n测试1: Excel读取性能');
  await tester.testExcelRead(testFile);

  // 测试2: 流式Excel读取性能
  console.log('\n测试2: 流式Excel读取性能');
  await tester.testExcelStreamReader(testFile, { batchSize: 2000 });

  // 测试3: 批处理性能
  console.log('\n测试3: 批处理性能');
  const testData = generator.generateRecords(20000);
  await tester.testBatchProcessor(testData, { batchSize: 1000 });

  // 测试4: 缓存性能
  console.log('\n测试4: 缓存性能');
  await tester.testCachePerformance(5000, { cacheSize: 1000 });

  // 测试5: 分析性能
  console.log('\n测试5: 分析性能');
  const records = generator.generateRecords(10000);
  await tester.testAnalysisPerformance(records);

  // 打印汇总
  tester.printSummary();

  return tester.results;
}

// 如果直接运行此文件，则执行测试
if (require.main === module) {
  runAllTests().catch(console.error);
}

module.exports = {
  PerformanceResult,
  PerformanceTester,
  TestDataGenerator,
  runAllTests
};
