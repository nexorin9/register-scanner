/**
 * 数据缓存管理器
 * 用于优化大数据量处理中的重复计算
 */

/**
 * 简单的LRU缓存
 */
class LRUCache {
  constructor(maxSize = 1000) {
    this.maxSize = maxSize;
    this.cache = new Map();
  }

  get(key) {
    if (!this.cache.has(key)) return null;
    const value = this.cache.get(key);
    this.cache.delete(key);
    this.cache.set(key, value);
    return value;
  }

  set(key, value) {
    if (this.cache.has(key)) {
      this.cache.delete(key);
    } else if (this.cache.size >= this.maxSize) {
      const oldestKey = this.cache.keys().next().value;
      this.cache.delete(oldestKey);
    }
    this.cache.set(key, value);
  }

  has(key) {
    return this.cache.has(key);
  }

  delete(key) {
    this.cache.delete(key);
  }

  clear() {
    this.cache.clear();
  }

  size() {
    return this.cache.size;
  }

  getStats() {
    return {
      maxSize: this.maxSize,
      currentSize: this.cache.size,
      usagePercentage: (this.cache.size / this.maxSize) * 100
    };
  }
}

/**
 * 多级缓存系统
 * L1: 内存缓存（最快）
 * L2: 进程内缓存（共享）
 */
class MultiLevelCache {
  constructor(options = {}) {
    const { l1Size = 1000, l2Size = 10000 } = options;
    this.l1Cache = new LRUCache(l1Size);
    this.l2Cache = new LRUCache(l2Size);
    this.hits = 0;
    this.misses = 0;
  }

  get(key) {
    // 先查L1
    if (this.l1Cache.has(key)) {
      this.hits++;
      return this.l1Cache.get(key);
    }

    // 再查L2
    if (this.l2Cache.has(key)) {
      this.hits++;
      const value = this.l2Cache.get(key);
      // L2命中则提升到L1
      this.l1Cache.set(key, value);
      return value;
    }

    this.misses++;
    return null;
  }

  set(key, value) {
    this.l1Cache.set(key, value);
    this.l2Cache.set(key, value);
  }

  delete(key) {
    this.l1Cache.delete(key);
    this.l2Cache.delete(key);
  }

  clear() {
    this.l1Cache.clear();
    this.l2Cache.clear();
    this.hits = 0;
    this.misses = 0;
  }

  getStats() {
    const total = this.hits + this.misses;
    return {
      l1: this.l1Cache.getStats(),
      l2: this.l2Cache.getStats(),
      hits: this.hits,
      misses: this.misses,
      hitRate: total > 0 ? (this.hits / total) * 100 : 0
    };
  }
}

/**
 * 记录分组缓存
 * 缓存按不同维度分组的记录
 */
class GroupedCache {
  constructor() {
    this.cache = new Map();
    this.groupStats = new Map();
  }

  /**
   * 按分组键缓存记录
   * @param {string} groupKey - 分组键（如 'department-metric'）
   * @param {Array} records - 记录数组
   */
  setGroup(groupKey, records) {
    if (!Array.isArray(records) || records.length === 0) return;

    this.cache.set(groupKey, records);

    // 更新分组统计
    const currentStats = this.groupStats.get(groupKey) || { count: 0, updates: 0 };
    this.groupStats.set(groupKey, {
      count: records.length,
      updates: currentStats.updates + 1
    });
  }

  /**
   * 获取分组记录
   * @param {string} groupKey - 分组键
   * @returns {Array} 记录数组
   */
  getGroup(groupKey) {
    return this.cache.get(groupKey) || [];
  }

  /**
   * 检查分组是否存在
   * @param {string} groupKey - 分组键
   * @returns {boolean}
   */
  hasGroup(groupKey) {
    return this.cache.has(groupKey);
  }

  /**
   * 删除分组
   * @param {string} groupKey - 分组键
   */
  deleteGroup(groupKey) {
    this.cache.delete(groupKey);
    this.groupStats.delete(groupKey);
  }

  /**
   * 获取分组统计
   * @returns {Object} 分组统计
   */
  getGroupStats() {
    const stats = {};
    for (const [key, value] of this.groupStats.entries()) {
      stats[key] = value;
    }
    return stats;
  }

  /**
   * 获取总统计
   * @returns {Object} 总统计
   */
  getStats() {
    let totalGroups = 0;
    let totalRecords = 0;

    for (const [, records] of this.cache.entries()) {
      totalGroups++;
      totalRecords += records.length;
    }

    return {
      totalGroups,
      totalRecords,
      groupStats: this.getGroupStats()
    };
  }

  /**
   * 清空缓存
   */
  clear() {
    this.cache.clear();
    this.groupStats.clear();
  }
}

/**
 * 分析结果缓存
 * 缓存规则检测的结果
 */
class AnalysisCache {
  constructor() {
    this.cache = new Map();
    this.config = {
      enabled: true,
      ttl: 60000, // 缓存有效期（ms）
      maxSize: 100
    };
  }

  /**
   * 生成缓存键
   * @param {string} ruleName - 规则名称
   * @param {Object} params - 规则参数
   * @returns {string} 缓存键
   */
  static generateKey(ruleName, params) {
    const sortedParams = Object.keys(params)
      .sort()
      .map(k => `${k}=${JSON.stringify(params[k])}`)
      .join('&');
    return `${ruleName}:${sortedParams}`;
  }

  /**
   * 获取缓存结果
   * @param {string} ruleName - 规则名称
   * @param {Object} params - 规则参数
   * @returns {any} 缓存结果
   */
  get(ruleName, params) {
    if (!this.config.enabled) return null;

    const key = AnalysisCache.generateKey(ruleName, params);

    if (!this.cache.has(key)) return null;

    const cached = this.cache.get(key);
    const now = Date.now();

    // 检查是否过期
    if (now - cached.timestamp > this.config.ttl) {
      this.cache.delete(key);
      return null;
    }

    return cached.result;
  }

  /**
   * 设置缓存结果
   * @param {string} ruleName - 规则名称
   * @param {Object} params - 规则参数
   * @param {any} result - 结果
   */
  set(ruleName, params, result) {
    if (!this.config.enabled) return;

    const key = AnalysisCache.generateKey(ruleName, params);

    // 移除最旧的项（如果超过最大大小）
    if (this.cache.size >= this.config.maxSize) {
      const oldestKey = this.cache.keys().next().value;
      this.cache.delete(oldestKey);
    }

    this.cache.set(key, {
      result,
      timestamp: Date.now()
    });
  }

  /**
   * 删除缓存
   * @param {string} ruleName - 规则名称
   * @param {Object} params - 规则参数
   */
  delete(ruleName, params) {
    const key = AnalysisCache.generateKey(ruleName, params);
    this.cache.delete(key);
  }

  /**
   * 清空缓存
   */
  clear() {
    this.cache.clear();
  }

  /**
   * 获取缓存统计
   * @returns {Object} 统计信息
   */
  getStats() {
    let totalHits = 0;
    let totalMisses = 0;

    // 简化的统计：实际使用中应添加计数器
    return {
      size: this.cache.size,
      maxSize: this.config.maxSize,
      ttl: this.config.ttl,
      enabled: this.config.enabled
    };
  }

  /**
   * 禁用缓存
   */
  disable() {
    this.config.enabled = false;
  }

  /**
   * 启用缓存
   */
  enable() {
    this.config.enabled = true;
  }
}

/**
 * 文件读取缓存
 * 缓存已读取的文件数据
 */
class FileReadCache {
  constructor(maxSize = 50) {
    this.maxSize = maxSize;
    this.cache = new Map();
  }

  /**
   * 检查文件是否已缓存
   * @param {string} filePath - 文件路径
   * @param {number} mtime - 修改时间戳
   * @returns {boolean}
   */
  isCached(filePath, mtime) {
    if (!this.cache.has(filePath)) return false;
    const cached = this.cache.get(filePath);
    return cached.mtime === mtime;
  }

  /**
   * 获取缓存的文件数据
   * @param {string} filePath - 文件路径
   * @returns {any} 缓存数据
   */
  get(filePath) {
    return this.cache.get(filePath)?.data || null;
  }

  /**
   * 设置文件缓存
   * @param {string} filePath - 文件路径
   * @param {any} data - 数据
   * @param {number} mtime - 修改时间戳
   */
  set(filePath, data, mtime) {
    if (this.cache.size >= this.maxSize) {
      const oldestKey = this.cache.keys().next().value;
      this.cache.delete(oldestKey);
    }
    this.cache.set(filePath, { data, mtime });
  }

  /**
   * 删除文件缓存
   * @param {string} filePath - 文件路径
   */
  delete(filePath) {
    this.cache.delete(filePath);
  }

  /**
   * 清空缓存
   */
  clear() {
    this.cache.clear();
  }

  /**
   * 获取统计
   * @returns {Object} 统计信息
   */
  getStats() {
    return {
      size: this.cache.size,
      maxSize: this.maxSize
    };
  }
}

/**
 * 性能监测缓存装饰器
 */
class CachedProcessor {
  constructor(processor, cache) {
    this.processor = processor;
    this.cache = cache;
  }

  /**
   * 处理数据（带缓存）
   * @param {string} cacheKey - 缓存键
   * @param {any} data - 输入数据
   * @returns {Promise<any>} 处理结果
   */
  async process(cacheKey, data) {
    // 尝试从缓存获取
    const cachedResult = this.cache.get(cacheKey);
    if (cachedResult !== null) {
      return cachedResult;
    }

    // 执行处理
    const result = await this.processor(data);

    // 存入缓存
    this.cache.set(cacheKey, result);

    return result;
  }

  /**
   * 获取缓存统计
   * @returns {Object} 统计信息
   */
  getStats() {
    return this.cache.getStats();
  }
}

/**
 * 批处理上下文缓存
 * 在批处理过程中共享上下文数据
 */
class BatchContext {
  constructor() {
    this.data = new Map();
    this.stats = new Map();
  }

  /**
   * 设置上下文数据
   * @param {string} key - 键
   * @param {any} value - 值
   */
  set(key, value) {
    this.data.set(key, value);
  }

  /**
   * 获取上下文数据
   * @param {string} key - 键
   * @param {any} defaultValue - 默认值
   * @returns {any}
   */
  get(key, defaultValue = null) {
    return this.data.get(key) ?? defaultValue;
  }

  /**
   * 更新统计
   * @param {string} name - 统计名称
   * @param {number} value - 值
   */
  updateStat(name, value = 1) {
    const current = this.stats.get(name) || 0;
    this.stats.set(name, current + value);
  }

  /**
   * 获取统计
   * @param {string} name - 统计名称
   * @returns {number}
   */
  getStat(name) {
    return this.stats.get(name) || 0;
  }

  /**
   * 获取所有统计
   * @returns {Object}
   */
  getAllStats() {
    const result = {};
    for (const [key, value] of this.stats.entries()) {
      result[key] = value;
    }
    return result;
  }

  /**
   * 重置统计
   */
  resetStats() {
    this.stats.clear();
  }

  /**
   * 清空上下文
   */
  clear() {
    this.data.clear();
    this.stats.clear();
  }
}

module.exports = {
  LRUCache,
  MultiLevelCache,
  GroupedCache,
  AnalysisCache,
  FileReadCache,
  CachedProcessor,
  BatchContext
};
