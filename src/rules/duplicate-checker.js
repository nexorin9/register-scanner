/**
 * 重复上报检测规则
 * 检测相同指标在不同周期重复上报的问题
 */

const Finding = require('../models/finding');

/**
 * 检测同一科室的重复上报
 * 定义：同一科室同一指标连续多期上报，且数值变化很小
 */
function detectDepartmentDuplicates(records, options = {}) {
  const {
    periodThreshold = 3,  // 连续上报期数阈值
    valueThreshold = 1    // 数值变化阈值（百分比）
  } = options;

  const findings = [];
  const reportType = Finding.TYPES.DUPLICATE;
  const severity = Finding.SEVERITIES.MEDIUM;

  // 按科室和指标分组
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

    // 检测连续多期数值几乎不变的记录
    let consecutiveCount = 1;
    let consecutiveRecords = [groupRecords[0]];

    for (let i = 1; i < groupRecords.length; i++) {
      const prev = groupRecords[i - 1];
      const curr = groupRecords[i];

      // 检查是否连续周期
      if (isConsecutivePeriod(prev.period, curr.period)) {
        // 检查数值变化
        const diff = curr.calculateDifference(prev);
        if (diff && Math.abs(diff.relative || 0) < valueThreshold) {
          consecutiveCount++;
          consecutiveRecords.push(curr);
        } else {
          // 数值变化大，重置计数
          if (consecutiveCount >= periodThreshold) {
            createFinding(
              consecutiveRecords,
              `科室 ${consecutiveRecords[0].department} 的指标 ${consecutiveRecords[0].metricName} 连续 ${consecutiveCount} 期数值几乎不变`,
              reportType,
              severity,
              findings
            );
          }
          consecutiveCount = 1;
          consecutiveRecords = [curr];
        }
      } else {
        // 不是连续周期，检查是否需要报告
        if (consecutiveCount >= periodThreshold) {
          createFinding(
            consecutiveRecords,
            `科室 ${consecutiveRecords[0].department} 的指标 ${consecutiveRecords[0].metricName} 连续 ${consecutiveCount} 期数值几乎不变`,
            reportType,
            severity,
            findings
          );
        }
        consecutiveCount = 1;
        consecutiveRecords = [curr];
      }
    }

    // 处理最后一组
    if (consecutiveCount >= periodThreshold) {
      createFinding(
        consecutiveRecords,
        `科室 ${consecutiveRecords[0].department} 的指标 ${consecutiveRecords[0].metricName} 连续 ${consecutiveCount} 期数值几乎不变`,
        reportType,
        severity,
        findings
      );
    }
  });

  return findings;
}

/**
 * 检测同一项目的重复上报
 * 定义：同一项目编码在多个指标中重复上报
 */
function detectProjectDuplicates(records, options = {}) {
  const {
    minOccurrences = 2  // 最小重复次数
  } = options;

  const findings = [];
  const reportType = Finding.TYPES.DUPLICATE;
  const severity = Finding.SEVERITIES.LOW;

  // 按项目编码分组
  const grouped = new Map();

  records.forEach(record => {
    if (!grouped.has(record.projectCode)) {
      grouped.set(record.projectCode, []);
    }
    grouped.get(record.projectCode).push(record);
  });

  // 检测每个项目
  grouped.forEach((projectRecords, projectCode) => {
    if (projectRecords.length >= minOccurrences) {
      const metrics = [...new Set(projectRecords.map(r => r.metricName))];

      if (metrics.length > 1) {
        createFinding(
          projectRecords,
          `项目 ${projectCode} 在 ${metrics.length} 个指标中重复上报：${metrics.join(', ')}`,
          reportType,
          severity,
          findings
        );
      }
    }
  });

  return findings;
}

/**
 * 检测时间窗口内的重复上报
 * 定义：如月报连续3个月相同数值
 */
function detectTimeWindowDuplicates(records, options = {}) {
  const {
    windowSize = 3,      // 时间窗口大小（期数）
    valueThreshold = 0   // 数值变化阈值（绝对值）
  } = options;

  const findings = [];
  const reportType = Finding.TYPES.DUPLICATE;
  const severity = Finding.SEVERITIES.HIGH;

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

    // 滑动窗口检测
    for (let i = 0; i <= groupRecords.length - windowSize; i++) {
      const window = groupRecords.slice(i, i + windowSize);
      const firstValue = window[0].value;

      // 检查窗口内所有值是否相同
      const allSame = window.every(r => Math.abs(r.value - firstValue) <= valueThreshold);

      if (allSame) {
        createFinding(
          window,
          `科室 ${window[0].department} 的指标 ${window[0].metricName} 在 ${windowSize} 个连续周期内数值完全相同`,
          reportType,
          severity,
          findings
        );
        break; // 每个分组只生成一个发现
      }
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
      })),
      periodRange: `${records[0].period} - ${records[records.length - 1].period}`
    }
  });

  findings.push(finding);
}

/**
 * 辅助函数：判断两个周期是否连续
 * 支持格式：YYYY-MM（月报）或 YYYY-Q（季报）
 */
function isConsecutivePeriod(period1, period2) {
  const date1 = parsePeriod(period1);
  const date2 = parsePeriod(period2);

  if (!date1 || !date2) return false;

  const diffMonths = (date2.year - date1.year) * 12 + (date2.month - date1.month);

  // 季报处理
  if (period1.includes('-Q') || period2.includes('-Q')) {
    return diffMonths === 3;
  }

  // 月报处理
  return diffMonths === 1;
}

/**
 * 辅助函数：解析周期字符串
 */
function parsePeriod(period) {
  if (!period) return null;

  // 月报格式：YYYY-MM
  const monthlyMatch = period.match(/^(\d{4})-(\d{2})$/);
  if (monthlyMatch) {
    return {
      year: parseInt(monthlyMatch[1]),
      month: parseInt(monthlyMatch[2])
    };
  }

  // 季报格式：YYYY-QN
  const quarterlyMatch = period.match(/^(\d{4})-Q(\d)$/);
  if (quarterlyMatch) {
    return {
      year: parseInt(quarterlyMatch[1]),
      month: (parseInt(quarterlyMatch[2]) - 1) * 3 + 1
    };
  }

  return null;
}

/**
 * 主检测函数：检测所有类型的重复上报
 */
function detectAllDuplicates(records) {
  const allFindings = [];

  // 检测科室重复上报
  allFindings.push(...detectDepartmentDuplicates(records));

  // 检测项目重复上报
  allFindings.push(...detectProjectDuplicates(records));

  // 检测时间窗口重复上报
  allFindings.push(...detectTimeWindowDuplicates(records));

  return allFindings;
}

module.exports = {
  detectAllDuplicates,
  detectDepartmentDuplicates,
  detectProjectDuplicates,
  detectTimeWindowDuplicates,
  isConsecutivePeriod,
  parsePeriod
};
