/**
 * 频繁修改检测规则
 * 检测同一数据频繁修改的低效上报行为
 */

const Finding = require('../models/finding');

/**
 * 检测频繁修改
 * 定义：同一指标多次修改（版本号 >= threshold）
 */
function detectFrequentRevisions(records, options = {}) {
  const {
    revisionThreshold = 3,  // 修改次数阈值
    minRecords = 2          // 最少记录数
  } = options;

  const findings = [];
  const reportType = Finding.TYPES.FREQUENT_REVISIONS;
  const severity = Finding.SEVERITIES.MEDIUM;

  // 按部门、指标、项目分组
  const grouped = new Map();

  records.forEach(record => {
    const key = `${record.departmentCode}-${record.metricId}-${record.projectCode}`;
    if (!grouped.has(key)) {
      grouped.set(key, []);
    }
    grouped.get(key).push(record);
  });

  // 检测每个分组
  grouped.forEach((groupRecords, key) => {
    // 按版本号降序排列（版本高的在前）
    groupRecords.sort((a, b) => b.version - a.version);

    const maxVersion = groupRecords[0].version;
    const minVersion = groupRecords[groupRecords.length - 1].version;

    // 计算实际修改次数（基于版本号差异）
    const actualRevisions = maxVersion - minVersion + 1;

    if (actualRevisions >= revisionThreshold && groupRecords.length >= minRecords) {
      // 计算平均修改间隔时间
      const timeIntervals = calculateTimeIntervals(groupRecords);

      const finding = createFinding(
        groupRecords,
        `科室 ${groupRecords[0].department} 的指标 ${groupRecords[0].metricName} 修改次数为 ${actualRevisions} 次（超过阈值 ${revisionThreshold}）`,
        reportType,
        severity,
        details => {
          details.maxVersion = maxVersion;
          details.minVersion = minVersion;
          details.recordCount = groupRecords.length;
          details.timeIntervals = timeIntervals;
        }
      );

      findings.push(finding);
    }
  });

  return findings;
}

/**
 * 计算时间间隔
 */
function calculateTimeIntervals(records) {
  // 按时间戳排序
  const sorted = [...records].sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));

  const intervals = [];
  for (let i = 1; i < sorted.length; i++) {
    const prevTime = new Date(sorted[i - 1].timestamp);
    const currTime = new Date(sorted[i].timestamp);
    const diffMs = currTime - prevTime;
    const diffHours = (diffMs / (1000 * 60 * 60)).toFixed(2);

    intervals.push({
      from: sorted[i - 1].timestamp,
      to: sorted[i].timestamp,
      hours: parseFloat(diffHours)
    });
  }

  // 计算统计信息
  if (intervals.length > 0) {
    const hoursArray = intervals.map(i => i.hours);
    const sum = hoursArray.reduce((a, b) => a + b, 0);
    const avg = (sum / hoursArray.length).toFixed(2);
    const min = Math.min(...hoursArray);
    const max = Math.max(...hoursArray);

    return {
      intervals,
      statistics: {
        average: parseFloat(avg),
        min,
        max,
        count: intervals.length
      }
    };
  }

  return { intervals: [], statistics: { average: 0, min: 0, max: 0, count: 0 } };
}

/**
 * 检测快速连续修改（短时间内多次修改）
 * 定义：24小时内修改超过指定次数
 */
function detectRapidRevisions(records, options = {}) {
  const {
    timeWindowHours = 24,   // 时间窗口（小时）
    revisionThreshold = 3    // 修改次数阈值
  } = options;

  const findings = [];
  const reportType = Finding.TYPES.FREQUENT_REVISIONS;
  const severity = Finding.SEVERITIES.HIGH;

  // 按部门、指标、项目分组
  const grouped = new Map();

  records.forEach(record => {
    const key = `${record.departmentCode}-${record.metricId}-${record.projectCode}`;
    if (!grouped.has(key)) {
      grouped.set(key, []);
    }
    grouped.get(key).push(record);
  });

  grouped.forEach((groupRecords, key) => {
    // 按时间排序
    groupRecords.sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));

    // 滑动窗口检测
    for (let i = 0; i < groupRecords.length; i++) {
      const windowStart = new Date(groupRecords[i].timestamp);
      const windowEnd = new Date(windowStart);
      windowEnd.setHours(windowEnd.getHours() + timeWindowHours);

      // 找出窗口内的所有记录
      const windowRecords = groupRecords.filter(r => {
        const recordTime = new Date(r.timestamp);
        return recordTime >= windowStart && recordTime <= windowEnd;
      });

      if (windowRecords.length >= revisionThreshold) {
        const finding = createFinding(
          windowRecords,
          `科室 ${windowRecords[0].department} 的指标 ${windowRecords[0].metricName} 在 ${timeWindowHours} 小时内修改 ${windowRecords.length} 次（超过阈值 ${revisionThreshold}）`,
          reportType,
          severity
        );

        // 记录详细的时间信息
        finding.details.intervalRecords = windowRecords.map(r => ({
          timestamp: r.timestamp,
          version: r.version
        }));

        findings.push(finding);
        break; // 每个分组只生成一个发现
      }
    }
  });

  return findings;
}

/**
 * 检测版本跳跃（版本号不连续）
 * 定义：版本号之间有较大跳跃，可能表示漏报或数据问题
 */
function detectVersionJumps(records, options = {}) {
  const {
    jumpThreshold = 2    // 版本跳跃阈值
  } = options;

  const findings = [];
  const reportType = Finding.TYPES.FREQUENT_REVISIONS;
  const severity = Finding.SEVERITIES.LOW;

  // 按部门、指标、项目分组
  const grouped = new Map();

  records.forEach(record => {
    const key = `${record.departmentCode}-${record.metricId}-${record.projectCode}`;
    if (!grouped.has(key)) {
      grouped.set(key, []);
    }
    grouped.get(key).push(record);
  });

  grouped.forEach((groupRecords, key) => {
    // 按版本号排序
    groupRecords.sort((a, b) => a.version - b.version);

    for (let i = 1; i < groupRecords.length; i++) {
      const currVersion = groupRecords[i].version;
      const prevVersion = groupRecords[i - 1].version;

      if (currVersion - prevVersion > jumpThreshold) {
        const finding = createFinding(
          [groupRecords[i - 1], groupRecords[i]],
          `科室 ${groupRecords[i].department} 的指标 ${groupRecords[i].metricName} 版本从 ${prevVersion} 跳跃到 ${currVersion}（跳跃超过 ${jumpThreshold}）`,
          reportType,
          severity
        );

        finding.details.versionGap = currVersion - prevVersion;
        findings.push(finding);
      }
    }
  });

  return findings;
}

/**
 * 辅助函数：创建Finding对象
 */
function createFinding(records, description, type, severity, detailCallback) {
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
        version: r.version,
        timestamp: r.timestamp
      })),
      versionRange: `${records.reduce((min, r) => Math.min(min, r.version), Infinity)} - ${records.reduce((max, r) => Math.max(max, r.version), 0)}`
    }
  });

  if (detailCallback) {
    detailCallback(finding.details);
  }

  return finding;
}

/**
 * 主检测函数：检测所有类型的频繁修改
 */
function detectAllFrequentRevisions(records) {
  const allFindings = [];

  // 检测频繁修改
  allFindings.push(...detectFrequentRevisions(records));

  // 检测快速连续修改
  allFindings.push(...detectRapidRevisions(records));

  // 检测版本跳跃
  allFindings.push(...detectVersionJumps(records));

  return allFindings;
}

module.exports = {
  detectAllFrequentRevisions,
  detectFrequentRevisions,
  detectRapidRevisions,
  detectVersionJumps,
  calculateTimeIntervals
};
