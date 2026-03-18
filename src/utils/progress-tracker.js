/**
 * 进度追踪器 - 用于跟踪长时间运行的操作
 * 支持多个任务的合并进度、预计时间计算等
 */

class ProgressTracker {
  /**
   * @param {Object} options - 配置选项
   * @param {string} options.taskName - 任务名称
   * @param {number} options.totalSteps - 总步骤数
   * @param {Function} options.onProgress - 进度回调(progress, description)
   */
  constructor(options = {}) {
    this.taskName = options.taskName || 'Unknown Task';
    this.totalSteps = options.totalSteps || 100;
    this.onProgress = options.onProgress || null;

    this.currentStep = 0;
    this.completedSteps = 0;
    this.startTime = null;
    this.status = 'pending'; // pending, running, completed, cancelled
    this.messages = [];
    this.lastUpdate = 0;
    this.minUpdateInterval = 100; // 最小更新间隔（ms）
  }

  /**
   * 开始任务
   */
  start() {
    this.startTime = Date.now();
    this.status = 'running';
    this.currentStep = 0;
    this.completedSteps = 0;
    this.messages = [];
    this._trackMessage(`任务开始: ${this.taskName}`);
  }

  /**
   * 更新进度
   * @param {number} step - 当前步骤
   * @param {string} message - 进度消息
   * @returns {boolean} 是否触发了回调
   */
  update(step, message = '') {
    if (this.status !== 'running') return false;

    const now = Date.now();
    if (now - this.lastUpdate < this.minUpdateInterval) return false;

    this.currentStep = step;
    this._trackMessage(message);

    const percentage = Math.min(100, (step / this.totalSteps) * 100);

    // 触发回调
    if (this.onProgress) {
      this.onProgress(percentage, message || this._getDefaultMessage(step));
    }

    this.lastUpdate = now;
    return true;
  }

  /**
   * 完成任务
   * @param {string} message - 完成消息
   */
  complete(message = '任务完成') {
    this.status = 'completed';
    this.completedSteps = this.totalSteps;
    this._trackMessage(message);
    this._logSummary();
  }

  /**
   * 取消任务
   * @param {string} reason - 取消原因
   */
  cancel(reason = '任务被取消') {
    this.status = 'cancelled';
    this._trackMessage(reason);
  }

  /**
   * 获取进度信息
   * @returns {Object} 进度信息
   */
  getProgress() {
    const elapsed = this.startTime ? Date.now() - this.startTime : 0;
    const elapsedSeconds = elapsed / 1000;

    let estimatedTotal = null;
    let remaining = null;

    if (this.currentStep > 0 && this.startTime) {
      const progressRatio = this.currentStep / this.totalSteps;
      estimatedTotal = elapsed / progressRatio;
      remaining = estimatedTotal - elapsed;
    }

    return {
      taskName: this.taskName,
      status: this.status,
      currentStep: this.currentStep,
      totalSteps: this.totalSteps,
      percentage: Math.min(100, (this.currentStep / this.totalSteps) * 100),
      elapsedSeconds: Math.round(elapsedSeconds * 100) / 100,
      estimatedTotalSeconds: estimatedTotal ? Math.round(estimatedTotal * 100) / 100 : null,
      remainingSeconds: remaining ? Math.round(remaining * 100) / 100 : null,
      messages: this.messages.slice(-20) // 最后20条消息
    };
  }

  /**
   * 记录消息
   */
  _trackMessage(message) {
    const timestamp = new Date().toISOString();
    this.messages.push({ timestamp, message });

    // 限制消息数量
    if (this.messages.length > 100) {
      this.messages.shift();
    }
  }

  /**
   * 获取默认消息
   */
  _getDefaultMessage(step) {
    return `处理中: ${step}/${this.totalSteps}`;
  }

  /**
   * 输出汇总信息
   */
  _logSummary() {
    const elapsed = this.startTime ? Date.now() - this.startTime : 0;
    const elapsedSeconds = Math.round(elapsed / 1000 * 100) / 100;
    console.log(`[${this.taskName}] 完成，耗时: ${elapsedSeconds}s`);
    console.log(`[${this.taskName}] 处理记录数: ${this.completedSteps}`);
  }

  /**
   * 重置进度追踪器
   */
  reset() {
    this.status = 'pending';
    this.currentStep = 0;
    this.completedSteps = 0;
    this.startTime = null;
    this.messages = [];
  }
}

/**
 * 组合进度追踪器 - 合并多个任务的进度
 */
class CompositeProgressTracker {
  constructor(trackers = []) {
    this.trackers = trackers;
    this.totalWeight = 0;
    this.completedWeight = 0;
    this.onProgress = null;

    // 计算总权重
    this.totalWeight = trackers.reduce((sum, tracker) => sum + (tracker.weight || 1), 0);

    // 设置 tracker 的回调
    this.trackers.forEach((tracker, index) => {
      const weight = tracker.weight || 1;
      const originalCallback = tracker.onProgress;
      tracker.onProgress = (percentage, message) => {
        // 计算加权进度
        const completed = trackers.reduce((sum, t, i) => {
          const w = t.weight || 1;
          const completedPercentage = t.status === 'completed' ? 100 : t.percentage || 0;
          return sum + (completedPercentage / 100) * w;
        }, 0);
        const overallPercentage = (completed / this.totalWeight) * 100;

        if (this.onProgress) {
          this.onProgress(overallPercentage, message);
        }
      };
    });
  }

  /**
   * 设置总进度回调
   */
  setProgressCallback(callback) {
    this.onProgress = callback;
  }

  /**
   * 获取组合进度
   */
  getProgress() {
    const completed = this.trackers.reduce((sum, tracker) => {
      const weight = tracker.weight || 1;
      const completedPercentage = tracker.status === 'completed' ? 100 : tracker.currentStep || 0;
      return sum + (completedPercentage / 100) * weight;
    }, 0);

    return {
      percentage: Math.min(100, (completed / this.totalWeight) * 100),
      trackers: this.trackers.map(t => t.getProgress())
    };
  }
}

module.exports = {
  ProgressTracker,
  CompositeProgressTracker
};
