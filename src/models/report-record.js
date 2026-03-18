/**
 * 上报记录模型
 * 表示一条GRA上报数据记录
 */

class ReportRecord {
  /**
   * @param {Object} data - 上报记录数据
   * @param {string} data.id - 记录唯一ID
   * @param {string} data.period - 上报周期（如：2025-01、2025-Q1）
   * @param {string} data.department - 科室名称
   * @param {string} data.departmentCode - 科室编码
   * @param {string} data.metricId - 指标ID
   * @param {string} data.metricName - 指标名称
   * @param {string} data.projectCode - 项目编码
   * @param {number} data.value - 上报数值
   * @param {string} data.timestamp - 上报时间
   * @param {number} data.version - 版本号（用于追踪修改次数）
   * @param {string} data.status - 状态（已提交、待审核、已审核）
   */
  constructor(data) {
    this.id = data.id || this.generateId();
    this.period = data.period;
    this.department = data.department;
    this.departmentCode = data.departmentCode;
    this.metricId = data.metricId;
    this.metricName = data.metricName;
    this.projectCode = data.projectCode;
    this.value = data.value;
    this.timestamp = data.timestamp || new Date().toISOString();
    this.version = data.version || 1;
    this.status = data.status || '已提交';
  }

  /**
   * 生成唯一ID
   */
  generateId() {
    return `R-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * 克隆记录（版本递增）
   */
  clone() {
    return new ReportRecord({
      ...this,
      version: this.version + 1,
      id: this.generateId()
    });
  }

  /**
   * 检查两个记录是否为同一指标的上报
   */
  isSameMetric(other) {
    return (
      this.departmentCode === other.departmentCode &&
      this.metricId === other.metricId
    );
  }

  /**
   * 计算与另一个记录的数值差异
   */
  calculateDifference(other) {
    if (!this.isSameMetric(other)) {
      return null;
    }
    // 验证数值有效性
    if (this.value == null || other.value == null ||
        typeof this.value !== 'number' || typeof other.value !== 'number' ||
        !Number.isFinite(this.value) || !Number.isFinite(other.value)) {
      return null;
    }
    return {
      absolute: this.value - other.value,
      relative: other.value !== 0 ? ((this.value - other.value) / other.value) * 100 : null
    };
  }
}

module.exports = ReportRecord;
