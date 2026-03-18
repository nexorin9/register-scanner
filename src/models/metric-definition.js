/**
 * 指标定义模型
 * 定义GRA上报指标的元数据
 */

class MetricDefinition {
  /**
   * @param {Object} data - 指标定义数据
   * @param {string} data.id - 指标ID
   * @param {string} data.name - 指标名称
   * @param {string} data.category - 指标分类（如：门诊、住院、财务）
   * @param {string} data.unit - 单位（如：人次、万元、次）
   * @param {string} data.calculateRule - 计算公式（可选）
   * @param {Object} data.constraints - 约束条件
   * @param {number} data.constraints.min - 最小值（可选）
   * @param {number} data.constraints.max - 最大值（可选）
   * @param {boolean} data.constraints.integer - 是否必须为整数
   * @param {Array} data.relatedMetrics - 关联指标ID列表（用于逻辑检查）
   */
  constructor(data) {
    this.id = data.id;
    this.name = data.name;
    this.category = data.category;
    this.unit = data.unit;
    this.calculateRule = data.calculateRule || null;
    this.constraints = data.constraints || {};
    this.relatedMetrics = data.relatedMetrics || [];
  }

  /**
   * 验证数值是否符合约束
   */
  validateValue(value) {
    const errors = [];

    if (this.constraints.integer && !Number.isInteger(value)) {
      errors.push(`数值必须为整数`);
    }

    if (this.constraints.min !== undefined && value < this.constraints.min) {
      errors.push(`数值不能小于 ${this.constraints.min}`);
    }

    if (this.constraints.max !== undefined && value > this.constraints.max) {
      errors.push(`数值不能大于 ${this.constraints.max}`);
    }

    return {
      valid: errors.length === 0,
      errors
    };
  }

  /**
   * 检查是否与另一个指标存在逻辑关系
   */
  hasLogicalRelation(otherMetric) {
    return (
      this.relatedMetrics.includes(otherMetric.id) ||
      otherMetric.relatedMetrics.includes(this.id)
    );
  }

  /**
   * 获取指标分类的显示名称
   */
  getCategoryDisplay() {
    const categoryMap = {
      '门诊': '门诊服务',
      '住院': '住院服务',
      '财务': '财务收支',
      '药品': '药品管理',
      '检查': '检查检验',
      '绩效': '绩效指标'
    };
    return categoryMap[this.category] || this.category;
  }
}

module.exports = MetricDefinition;
