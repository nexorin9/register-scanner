/**
 * 频繁修改检测规则单元测试
 */

const {
  detectAllFrequentRevisions,
  detectFrequentRevisions,
  detectRapidRevisions,
  detectVersionJumps,
  calculateTimeIntervals
} = require('../../src/rules/revisions-checker');
const Finding = require('../../src/models/finding');
const ReportRecord = require('../../src/models/report-record');

describe('频繁修改检测规则', () => {
  describe('calculateTimeIntervals', () => {
    test('应该计算正确的时间间隔', () => {
      const records = [
        new ReportRecord({
          id: 'R1',
          timestamp: '2025-01-01T10:00:00Z',
          version: 1
        }),
        new ReportRecord({
          id: 'R2',
          timestamp: '2025-01-01T14:00:00Z',
          version: 2
        }),
        new ReportRecord({
          id: 'R3',
          timestamp: '2025-01-02T10:00:00Z',
          version: 3
        })
      ];

      const result = calculateTimeIntervals(records);

      expect(result.intervals).toHaveLength(2);
      expect(result.intervals[0].hours).toBeCloseTo(4, 0);
      expect(result.intervals[1].hours).toBeCloseTo(20, 0);
      expect(result.statistics.count).toBe(2);
    });

    test('应该处理只有一个记录的情况', () => {
      const records = [
        new ReportRecord({
          id: 'R1',
          timestamp: '2025-01-01T10:00:00Z',
          version: 1
        })
      ];

      const result = calculateTimeIntervals(records);

      expect(result.intervals).toHaveLength(0);
      expect(result.statistics.average).toBe(0);
    });

    test('应该处理空输入', () => {
      const result = calculateTimeIntervals([]);
      expect(result.intervals).toHaveLength(0);
      expect(result.statistics.count).toBe(0);
    });
  });

  describe('detectFrequentRevisions', () => {
    test('应该检测到修改次数超过阈值', () => {
      const records = [
        new ReportRecord({ id: 'R1', departmentCode: 'A001', metricId: 'M001', projectCode: 'PRJ-001', period: '2025-01', department: 'A', metricName: '指标A', value: 100, version: 1, timestamp: '2025-01-01T10:00:00Z' }),
        new ReportRecord({ id: 'R2', departmentCode: 'A001', metricId: 'M001', projectCode: 'PRJ-001', period: '2025-01', department: 'A', metricName: '指标A', value: 110, version: 2, timestamp: '2025-01-02T10:00:00Z' }),
        new ReportRecord({ id: 'R3', departmentCode: 'A001', metricId: 'M001', projectCode: 'PRJ-001', period: '2025-01', department: 'A', metricName: '指标A', value: 120, version: 3, timestamp: '2025-01-03T10:00:00Z' }),
        new ReportRecord({ id: 'R4', departmentCode: 'A001', metricId: 'M001', projectCode: 'PRJ-001', period: '2025-01', department: 'A', metricName: '指标A', value: 130, version: 4, timestamp: '2025-01-04T10:00:00Z' })
      ];

      const findings = detectFrequentRevisions(records, { revisionThreshold: 3 });

      expect(findings).toHaveLength(1);
      expect(findings[0].description).toContain('4');
      expect(findings[0].description).toContain('超过阈值 3');
      expect(findings[0].type).toBe(Finding.TYPES.FREQUENT_REVISIONS);
    });

    test('当修改次数未超过阈值时不应该触发', () => {
      const records = [
        new ReportRecord({ id: 'R1', departmentCode: 'A001', metricId: 'M001', projectCode: 'PRJ-001', period: '2025-01', department: 'A', metricName: '指标A', value: 100, version: 1 }),
        new ReportRecord({ id: 'R2', departmentCode: 'A001', metricId: 'M001', projectCode: 'PRJ-001', period: '2025-01', department: 'A', metricName: '指标A', value: 110, version: 2 })
      ];

      const findings = detectFrequentRevisions(records, { revisionThreshold: 3 });
      expect(findings).toHaveLength(0);
    });

    test('应该处理空输入', () => {
      const findings = detectFrequentRevisions([]);
      expect(findings).toEqual([]);
    });
  });

  describe('detectRapidRevisions', () => {
    test('应该检测到24小时内多次修改', () => {
      const records = [
        new ReportRecord({
          id: 'R1',
          departmentCode: 'A001',
          metricId: 'M001',
          projectCode: 'PRJ-001',
          period: '2025-01',
          department: 'A',
          metricName: '指标A',
          value: 100,
          version: 1,
          timestamp: '2025-01-01T10:00:00Z'
        }),
        new ReportRecord({
          id: 'R2',
          departmentCode: 'A001',
          metricId: 'M001',
          projectCode: 'PRJ-001',
          period: '2025-01',
          department: 'A',
          metricName: '指标A',
          value: 110,
          version: 2,
          timestamp: '2025-01-01T12:00:00Z'
        }),
        new ReportRecord({
          id: 'R3',
          departmentCode: 'A001',
          metricId: 'M001',
          projectCode: 'PRJ-001',
          period: '2025-01',
          department: 'A',
          metricName: '指标A',
          value: 120,
          version: 3,
          timestamp: '2025-01-01T14:00:00Z'
        })
      ];

      const findings = detectRapidRevisions(records, { timeWindowHours: 24, revisionThreshold: 3 });

      expect(findings).toHaveLength(1);
      expect(findings[0].description).toContain('24');
      expect(findings[0].description).toContain('3');
    });

    test('当修改间隔超过时间窗口时不应该触发', () => {
      const records = [
        new ReportRecord({
          id: 'R1',
          departmentCode: 'A001',
          metricId: 'M001',
          projectCode: 'PRJ-001',
          period: '2025-01',
          department: 'A',
          metricName: '指标A',
          value: 100,
          version: 1,
          timestamp: '2025-01-01T10:00:00Z'
        }),
        new ReportRecord({
          id: 'R2',
          departmentCode: 'A001',
          metricId: 'M001',
          projectCode: 'PRJ-001',
          period: '2025-01',
          department: 'A',
          metricName: '指标A',
          value: 110,
          version: 2,
          timestamp: '2025-01-03T10:00:00Z' // 2天后
        }),
        new ReportRecord({
          id: 'R3',
          departmentCode: 'A001',
          metricId: 'M001',
          projectCode: 'PRJ-001',
          period: '2025-01',
          department: 'A',
          metricName: '指标A',
          value: 120,
          version: 3,
          timestamp: '2025-01-05T10:00:00Z' // 再2天后
        })
      ];

      const findings = detectRapidRevisions(records, { timeWindowHours: 24, revisionThreshold: 3 });
      expect(findings).toHaveLength(0);
    });

    test('应该处理空输入', () => {
      const findings = detectRapidRevisions([]);
      expect(findings).toEqual([]);
    });
  });

  describe('detectVersionJumps', () => {
    test('应该检测到版本跳跃超过阈值', () => {
      const records = [
        new ReportRecord({ id: 'R1', departmentCode: 'A001', metricId: 'M001', projectCode: 'PRJ-001', period: '2025-01', department: 'A', metricName: '指标A', value: 100, version: 1 }),
        new ReportRecord({ id: 'R2', departmentCode: 'A001', metricId: 'M001', projectCode: 'PRJ-001', period: '2025-01', department: 'A', metricName: '指标A', value: 110, version: 4 }) // 版本跳跃3
      ];

      const findings = detectVersionJumps(records, { jumpThreshold: 2 });

      expect(findings).toHaveLength(1);
      expect(findings[0].description).toContain('跳跃超过 2');
      expect(findings[0].details.versionGap).toBe(3);
    });

    test('当版本连续时不应该触发', () => {
      const records = [
        new ReportRecord({ id: 'R1', departmentCode: 'A001', metricId: 'M001', projectCode: 'PRJ-001', period: '2025-01', department: 'A', metricName: '指标A', value: 100, version: 1 }),
        new ReportRecord({ id: 'R2', departmentCode: 'A001', metricId: 'M001', projectCode: 'PRJ-001', period: '2025-01', department: 'A', metricName: '指标A', value: 110, version: 2 }),
        new ReportRecord({ id: 'R3', departmentCode: 'A001', metricId: 'M001', projectCode: 'PRJ-001', period: '2025-01', department: 'A', metricName: '指标A', value: 120, version: 3 })
      ];

      const findings = detectVersionJumps(records, { jumpThreshold: 2 });
      expect(findings).toHaveLength(0);
    });

    test('应该处理空输入', () => {
      const findings = detectVersionJumps([]);
      expect(findings).toEqual([]);
    });
  });

  describe('detectAllFrequentRevisions', () => {
    test('应该运行所有检测器', () => {
      const records = [
        // 频繁修改数据
        new ReportRecord({ id: 'R1', departmentCode: 'A001', metricId: 'M001', projectCode: 'PRJ-001', period: '2025-01', department: 'A', metricName: '指标A', value: 100, version: 1, timestamp: '2025-01-01T10:00:00Z' }),
        new ReportRecord({ id: 'R2', departmentCode: 'A001', metricId: 'M001', projectCode: 'PRJ-001', period: '2025-01', department: 'A', metricName: '指标A', value: 110, version: 2, timestamp: '2025-01-02T10:00:00Z' }),
        new ReportRecord({ id: 'R3', departmentCode: 'A001', metricId: 'M001', projectCode: 'PRJ-001', period: '2025-01', department: 'A', metricName: '指标A', value: 120, version: 3, timestamp: '2025-01-03T10:00:00Z' }),
        new ReportRecord({ id: 'R4', departmentCode: 'A001', metricId: 'M001', projectCode: 'PRJ-001', period: '2025-01', department: 'A', metricName: '指标A', value: 130, version: 4, timestamp: '2025-01-04T10:00:00Z' }),
        // 版本跳跃数据
        new ReportRecord({ id: 'R5', departmentCode: 'B001', metricId: 'M002', projectCode: 'PRJ-002', period: '2025-01', department: 'B', metricName: '指标B', value: 200, version: 1 }),
        new ReportRecord({ id: 'R6', departmentCode: 'B001', metricId: 'M002', projectCode: 'PRJ-002', period: '2025-01', department: 'B', metricName: '指标B', value: 210, version: 5 })
      ];

      const findings = detectAllFrequentRevisions(records);

      expect(Array.isArray(findings)).toBe(true);
      // 应该至少有一个发现
      expect(findings.length).toBeGreaterThanOrEqual(1);
    });
  });
});
