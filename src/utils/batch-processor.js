/**
 * 批次处理器 - 用于大数据量处理
 * 实现分批处理、进度追踪和内存优化
 */

/**
 * 将数组分割成批次
 * @param {Array} array - 待分批的数组
 * @param {number} batchSize - 每批大小
 * @returns {Array<Array>} 批次数组
 */
function chunkArray(array, batchSize) {
  if (!Array.isArray(array) || batchSize <= 0) {
    return [];
  }

  const chunks = [];
  for (let i = 0; i < array.length; i += batchSize) {
    chunks.push(array.slice(i, i + batchSize));
  }
  return chunks;
}

/**
 * 批次处理器类
 */
class BatchProcessor {
  /**
   * @param {Object} options - 配置选项
   * @param {number} options.batchSize - 每批大小（默认1000）
   * @param {Function} options.processor - 批处理函数(item, index) => any
   * @param {Function} options.onProgress - 进度回调(total, processed, percentage)
   * @param {Function} options.onBatchComplete - 批次完成回调(batchIndex, batchCount)
   */
  constructor(options = {}) {
    this.batchSize = options.batchSize || 1000;
    this.processor = options.processor || ((item) => item);
    this.onProgress = options.onProgress || null;
    this.onBatchComplete = options.onBatchComplete || null;
    this.total = 0;
    this.processed = 0;
  }

  /**
   * 处理批次数据
   * @param {Array} data - 待处理数据
   * @returns {Promise<Array>} 处理结果数组
   */
  async process(data) {
    if (!Array.isArray(data) || data.length === 0) {
      return [];
    }

    this.total = data.length;
    this.processed = 0;
    const results = [];

    const batches = chunkArray(data, this.batchSize);
    const totalBatches = batches.length;

    for (let i = 0; i < totalBatches; i++) {
      const batch = batches[i];
      const batchResults = [];

      for (let j = 0; j < batch.length; j++) {
        const result = await this.processor(batch[j], this.processed);
        batchResults.push(result);
        this.processed++;
      }

      results.push(...batchResults);

      // 触发进度回调
      if (this.onProgress) {
        this.onProgress(this.total, this.processed, (this.processed / this.total) * 100);
      }

      // 触发批次完成回调
      if (this.onBatchComplete) {
        this.onBatchComplete(i, totalBatches);
      }

      // 异步yield，避免阻塞事件循环
      if (i < totalBatches - 1) {
        await new Promise(resolve => setImmediate(resolve));
      }
    }

    return results;
  }

  /**
   * 清理资源
   */
  dispose() {
    this.total = 0;
    this.processed = 0;
  }
}

/**
 * 流式处理辅助函数 - 用于处理超大数据集
 * 不等待所有结果，边处理边返回
 * @param {Array} data - 待处理数据
 * @param {Function} processor - 处理函数
 * @param {number} batchSize - 批次大小
 * @returns {AsyncGenerator} 异步生成器
 */
async function* streamProcess(data, processor, batchSize = 1000) {
  for (let i = 0; i < data.length; i += batchSize) {
    const batch = data.slice(i, i + batchSize);
    const results = await Promise.all(batch.map((item, index) => processor(item, i + index)));
    yield* results;
  }
}

/**
 * 内存优化的数组处理（适用于超大数据集）
 * 使用迭代器避免一次性加载所有数据
 */
class MemoryOptimizedProcessor {
  constructor(getDataIterator, batchSize = 500) {
    this.getDataIterator = getDataIterator;
    this.batchSize = batchSize;
  }

  /**
   * 处理数据并返回结果数组
   * @param {Function} processor - 处理函数
   * @returns {Promise<Array>} 结果数组
   */
  async process(processor) {
    const results = [];
    let count = 0;

    for await (const batch of this._createBatchIterator()) {
      const batchResults = await Promise.all(
        batch.map((item, index) => processor(item, count + index))
      );
      results.push(...batchResults);
      count += batch.length;
    }

    return results;
  }

  /**
   * 创建批次迭代器
   * @returns {AsyncGenerator}
   */
  async *_createBatchIterator() {
    const data = this.getDataIterator();

    let batch = [];
    for await (const item of data) {
      batch.push(item);

      if (batch.length >= this.batchSize) {
        yield batch;
        batch = [];
      }
    }

    if (batch.length > 0) {
      yield batch;
    }
  }
}

module.exports = {
  chunkArray,
  BatchProcessor,
  streamProcess,
  MemoryOptimizedProcessor
};
