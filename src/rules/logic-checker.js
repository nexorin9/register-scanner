/**
 * 逻辑矛盾检测规则
 * 检测同一指标在不同报表中数值矛盾
 */

const Finding = require('../models/finding');

/**
 * 检测跨周期数值异常波动
 * 定义：增长超过100%或减少超过100%
 */
function detectExtremeFluctuation(records, options = {}) {
  const {
    growthThreshold = 100,     // 增长阈值百分比
    declineThreshold = -100    // 下降阈值百分比
  } = options;

  const findings = [];
  const reportType = Finding.TYPES.LOGIC_CONFLICT;
  const severity = Finding.SEVERITIES.MEDIUM;

  // 按部门和指标分组
  const grouped = new Map();

  records.forEach(record => {
    const key = `${record.departmentCode}-${record.metricId}`;
    if (!grouped.has(key)) {
      grouped.set(key, []);
    }
    grouped.get(key).push(record);
  });

  // 检测每个分组
  grouped.forEach((groupRecords, key) => {
    // 按周期排序
    groupRecords.sort((a, b) => a.period.localeCompare(b.period));

    for (let i = 1; i < groupRecords.length; i++) {
      const prev = groupRecords[i - 1];
      const curr = groupRecords[i];

      const diff = curr.calculateDifference(prev);

      if (diff && diff.relative !== null) {
        if (diff.relative > growthThreshold) {
          createFinding(
            [prev, curr],
            `科室 ${curr.department} 的指标 ${curr.metricName} 从 ${prev.period} 到 ${curr.period} 增长 ${diff.relative.toFixed(2)}% (超过 ${growthThreshold}%)`,
            reportType,
            Finding.SEVERITIES.HIGH,
            findings
          );
        } else if (diff.relative < declineThreshold) {
          createFinding(
            [prev, curr],
            `科室 ${curr.department} 的指标 ${curr.metricName} 从 ${prev.period} 到 ${curr.period} 下降 ${Math.abs(diff.relative).toFixed(2)}% (超过 ${Math.abs(declineThreshold)}%)`,
            reportType,
            Finding.SEVERITIES.HIGH,
            findings
          );
        }
      }
    }
  });

  return findings;
}

/**
 * 检测指标间逻辑关系
 * 定义：总收入 = 门诊收入 + 住院收入
 */
function detectLogicRelationships(records, metrics, options = {}) {
  const {
    tolerance = 0.01    // 允许的误差比例（1%）
  } = options;

  const findings = [];
  const reportType = Finding.TYPES.LOGIC_CONFLICT;
  const severity = Finding.SEVERITIES.HIGH;

  // 首先构建指标ID到指标定义的映射
  const metricMap = new Map();
  metrics.forEach(metric => {
    metricMap.set(metric.id, metric);
  });

  // 按周期和部门分组
  const grouped = new Map();

  records.forEach(record => {
    const key = `${record.period}-${record.departmentCode}`;
    if (!grouped.has(key)) {
      grouped.set(key, []);
    }
    grouped.get(key).push(record);
  });

  // 检测每个分组的逻辑关系
  grouped.forEach((groupRecords, key) => {
    groupRecords.forEach(record => {
      // 检查总收入逻辑
      if (record.metricId === 'M004') { // 总收入
        const prev = groupRecords.find(r => r.metricId === 'M002'); // 门诊收入
        const hosp = groupRecords.find(r => r.metricId === 'M003'); // 住院收入

        if (prev && hosp) {
          const expected = prev.value + hosp.value;
          const actual = record.value;
          const diffRate = expected !== 0 ? Math.abs(expected - actual) / expected : 0;

          if (diffRate > tolerance) {
            createFinding(
              [prev, hosp, record],
              `科室 ${record.department} 在 ${record.period} 的总收入 ${record.value} ≠ 门诊收入(${prev.value}) + 住院收入(${hosp.value}) = ${expected}`,
              reportType,
              severity,
              findings
            );
          }
        }
      }
    });
  });

  return findings;
}

/**
 * 检测同比/环比异常
 * 定义：与去年同期或上期相比变化异常
 */
function detectYoYMoM(records, options = {}) {
  const {
    yoYThreshold = 50,     // 同比变化阈值百分比
    momThreshold = 30      // 环比变化阈值百分比
  } = options;

  const findings = [];
  const reportType = Finding.TYPES.LOGIC_CONFLICT;
  const severity = Finding.SEVERITIES.MEDIUM;

  // 按部门和指标分组
  const grouped = new Map();

  records.forEach(record => {
    const key = `${record.departmentCode}-${record.metricId}`;
    if (!grouped.has(key)) {
      grouped.set(key, []);
    }
    grouped.get(key).push(record);
  });

  grouped.forEach((groupRecords, key) => {
    // 按周期排序
    groupRecords.sort((a, b) => a.period.localeCompare(b.period));

    for (let i = 1; i < groupRecords.length; i++) {
      const curr = groupRecords[i];
      const prev = groupRecords[i - 1];

      // 计算环比
      const momDiff = curr.calculateDifference(prev);
      if (momDiff && momDiff.relative !== null) {
        if (Math.abs(momDiff.relative) > momThreshold) {
          createFinding(
            [prev, curr],
            `科室 ${curr.department} 的指标 ${curr.metricName} 环比变化 ${Math.abs(momDiff.relative).toFixed(2)}% (超过 ${momThreshold}%)`,
            reportType,
            severity,
            findings
          );
        }
      }
    }
  });

  return findings;
}

/**
 * 检测数值为负的异常情况（适用于不应为负的指标）
 */
function detectNegativeValues(records, options = {}) {
  const {
    acceptableMetrics = []    // 允许为负的指标ID列表
  } = options;

  const findings = [];
  const reportType = Finding.TYPES.LOGIC_CONFLICT;
  const severity = Finding.SEVERITIES.MEDIUM;

  records.forEach(record => {
    if (record.value < 0 && !acceptableMetrics.includes(record.metricId)) {
      createFinding(
        [record],
        `科室 ${record.department} 的指标 ${record.metricName} 在 ${record.period} 的数值为负值 ${record.value}`,
        reportType,
        severity,
        findings
      );
    }
  });

  return findings;
}

/**
 * 辅助函数：创建Finding对象
 */
function createFinding(records, description, type, severity, findings) {
  const finding = new Finding({
    type,
    severity,
    description,
    involvedRecords: records.map(r => r.id),
    details: {
      records: records.map(r => ({
        id: r.id,
        period: r.period,
        department: r.department,
        metricName: r.metricName,
        value: r.value
      }))
    }
  });

  findings.push(finding);
}

/**
 * 主检测函数：检测所有类型的逻辑矛盾
 */
function detectAllLogicConflicts(records, metrics) {
  const allFindings = [];

  // 检测极端波动
  allFindings.push(...detectExtremeFluctuation(records));

  // 检测逻辑关系
  allFindings.push(...detectLogicRelationships(records, metrics));

  // 检测同比/环比异常
  allFindings.push(...detectYoYMoM(records));

  // 检测负值
  allFindings.push(...detectNegativeValues(records));

  return allFindings;
}

module.exports = {
  detectAllLogicConflicts,
  detectExtremeFluctuation,
  detectLogicRelationships,
  detectYoYMoM,
  detectNegativeValues
};
