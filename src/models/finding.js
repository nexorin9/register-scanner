/**
 * 发现的效率问题模型
 * 表示检测到的重复上报、逻辑矛盾、频繁修改等问题
 */

class Finding {
  /**
   * @param {Object} data - 发现的问题数据
   * @param {string} data.id - 发现ID
   * @param {string} data.type - 问题类型（duplicate、logic_conflict、frequent_revisions）
   * @param {string} data.severity - 严重程度（low、medium、high、critical）
   * @param {string} data.description - 问题描述
   * @param {Array} data.involvedRecords - 涉及的上报记录ID
   * @param {Object} data.details - 详细信息（JSON格式）
   * @param {string} data.detectedAt - 检测时间
   * @param {string} data.status - 状态（pending、confirmed、resolved）
   * @param {string} data.resolvedAt - 解决时间（可选）
   * @param {string} data.resolver - 解决者（可选）
   * @param {string} data.notes - 解决备注（可选）
   */
  constructor(data) {
    this.id = data.id || this.generateId();
    this.type = data.type;
    this.severity = data.severity || 'medium';
    this.description = data.description;
    this.involvedRecords = data.involvedRecords || [];
    this.details = data.details || {};
    this.detectedAt = data.detectedAt || new Date().toISOString();
    this.status = data.status || 'pending';
    this.resolvedAt = data.resolvedAt || null;
    this.resolver = data.resolver || null;
    this.notes = data.notes || null;
  }

  /**
   * 生成唯一ID
   */
  generateId() {
    return `F-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * 标记为已确认
   */
  confirm() {
    this.status = 'confirmed';
  }

  /**
   * 标记为已解决
   */
  resolve(resolver, notes) {
    this.status = 'resolved';
    this.resolvedAt = new Date().toISOString();
    this.resolver = resolver;
    this.notes = notes || null;
  }

  /**
   * 检查问题是否为特定类型
   */
  isType(type) {
    return this.type === type;
  }

  /**
   * 检查问题是否为特定严重程度
   */
  isSeverity(severity) {
    return this.severity === severity;
  }

  /**
   * 获取严重程度的显示名称
   */
  getSeverityDisplay() {
    const severityMap = {
      'low': '低',
      'medium': '中',
      'high': '高',
      'critical': '严重'
    };
    return severityMap[this.severity] || this.severity;
  }

  /**
   * 获取问题类型的显示名称
   */
  getTypeDisplay() {
    const typeMap = {
      'duplicate': '重复上报',
      'logic_conflict': '逻辑矛盾',
      'frequent_revisions': '频繁修改'
    };
    return typeMap[this.type] || this.type;
  }
}

// 常见问题类型常量
Finding.TYPES = {
  DUPLICATE: 'duplicate',           // 重复上报
  LOGIC_CONFLICT: 'logic_conflict', // 逻辑矛盾
  FREQUENT_REVISIONS: 'frequent_revisions' // 频繁修改
};

// 严重程度常量
Finding.SEVERITIES = {
  LOW: 'low',
  MEDIUM: 'medium',
  HIGH: 'high',
  CRITICAL: 'critical'
};

module.exports = Finding;
