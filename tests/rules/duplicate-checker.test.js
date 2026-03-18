/**
 * 重复上报检测规则单元测试
 */

const {
  detectAllDuplicates,
  detectDepartmentDuplicates,
  detectProjectDuplicates,
  detectTimeWindowDuplicates,
  isConsecutivePeriod,
  parsePeriod
} = require('../../src/rules/duplicate-checker');
const Finding = require('../../src/models/finding');
const ReportRecord = require('../../src/models/report-record');

describe('重复上报检测规则', () => {
  describe('isConsecutivePeriod', () => {
    test('应该正确判断两个连续月份', () => {
      expect(isConsecutivePeriod('2025-01', '2025-02')).toBe(true);
      expect(isConsecutivePeriod('2025-11', '2025-12')).toBe(true);
    });

    test('应该正确判断两个非连续月份', () => {
      expect(isConsecutivePeriod('2025-01', '2025-03')).toBe(false);
      expect(isConsecutivePeriod('2025-12', '2026-01')).toBe(true);
    });

    test('应该正确判断季报连续性', () => {
      expect(isConsecutivePeriod('2025-Q1', '2025-Q2')).toBe(true);
      expect(isConsecutivePeriod('2025-Q1', '2025-Q3')).toBe(false);
    });

    test('应该处理无效输入', () => {
      expect(isConsecutivePeriod('invalid', '2025-01')).toBe(false);
      expect(isConsecutivePeriod(null, '2025-01')).toBe(false);
      expect(isConsecutivePeriod('', '2025-01')).toBe(false);
    });
  });

  describe('parsePeriod', () => {
    test('应该正确解析月报格式', () => {
      const result = parsePeriod('2025-03');
      expect(result).toEqual({ year: 2025, month: 3 });
    });

    test('应该正确解析季报格式', () => {
      const result = parsePeriod('2025-Q2');
      expect(result).toEqual({ year: 2025, month: 4 });
    });

    test('应该处理无效输入', () => {
      expect(parsePeriod('invalid')).toBeNull();
      expect(parsePeriod(null)).toBeNull();
      expect(parsePeriod('')).toBeNull();
    });
  });

  describe('detectDepartmentDuplicates', () => {
    let records;

    beforeEach(() => {
      records = [
        new ReportRecord({
          id: 'R1',
          period: '2025-01',
          department: '门诊部',
          departmentCode: 'OP-001',
          metricId: 'M001',
          metricName: '门诊人次',
          value: 15000
        }),
        new ReportRecord({
          id: 'R2',
          period: '2025-02',
          department: '门诊部',
          departmentCode: 'OP-001',
          metricId: 'M001',
          metricName: '门诊人次',
          value: 15005
        }),
        new ReportRecord({
          id: 'R3',
          period: '2025-03',
          department: '门诊部',
          departmentCode: 'OP-001',
          metricId: 'M001',
          metricName: '门诊人次',
          value: 15010
        }),
        new ReportRecord({
          id: 'R4',
          period: '2025-04',
          department: '门诊部',
          departmentCode: 'OP-001',
          metricId: 'M001',
          metricName: '门诊人次',
          value: 15015
        }),
        // 不连续的记录 - 不应该触发
        new ReportRecord({
          id: 'R5',
          period: '2025-06',
          department: '门诊部',
          departmentCode: 'OP-001',
          metricId: 'M001',
          metricName: '门诊人次',
          value: 15200
        })
      ];
    });

    test('应该检测到科室重复上报（连续3期数值几乎不变）', () => {
      const findings = detectDepartmentDuplicates(records, { periodThreshold: 3 });

      expect(findings).toHaveLength(1);
      expect(findings[0].type).toBe(Finding.TYPES.DUPLICATE);
      expect(findings[0].description).toBe('科室 门诊部 的指标 门诊人次 连续 4 期数值几乎不变');
    });

    test('应该返回空数组当没有重复时', () => {
      const findings = detectDepartmentDuplicates(records, { periodThreshold: 5 });
      expect(findings).toHaveLength(0);
    });

    test('应该处理空输入', () => {
      const findings = detectDepartmentDuplicates([]);
      expect(findings).toEqual([]);
    });
  });

  describe('detectProjectDuplicates', () => {
    test('应该检测到项目在多个指标中重复上报', () => {
      const records = [
        new ReportRecord({ id: 'R1', projectCode: 'PRJ-001', metricId: 'M001', metricName: '指标A', department: 'A', departmentCode: 'A001', period: '2025-01', value: 100 }),
        new ReportRecord({ id: 'R2', projectCode: 'PRJ-001', metricId: 'M002', metricName: '指标B', department: 'A', departmentCode: 'A001', period: '2025-01', value: 200 }),
        new ReportRecord({ id: 'R3', projectCode: 'PRJ-001', metricId: 'M003', metricName: '指标C', department: 'A', departmentCode: 'A001', period: '2025-01', value: 300 })
      ];

      const findings = detectProjectDuplicates(records);

      expect(findings).toHaveLength(1);
      expect(findings[0].description).toContain('PRJ-001');
      expect(findings[0].description).toContain('3');
    });

    test('不应该检测到单个指标的项目记录', () => {
      const records = [
        new ReportRecord({ id: 'R1', projectCode: 'PRJ-001', metricId: 'M001', metricName: '指标A', department: 'A', departmentCode: 'A001', period: '2025-01', value: 100 })
      ];

      const findings = detectProjectDuplicates(records);
      expect(findings).toHaveLength(0);
    });
  });

  describe('detectTimeWindowDuplicates', () => {
    test('应该检测到连续3期数值完全相同', () => {
      const records = [
        new ReportRecord({ id: 'R1', period: '2025-01', department: 'A', departmentCode: 'A001', metricId: 'M001', metricName: '指标A', value: 100 }),
        new ReportRecord({ id: 'R2', period: '2025-02', department: 'A', departmentCode: 'A001', metricId: 'M001', metricName: '指标A', value: 100 }),
        new ReportRecord({ id: 'R3', period: '2025-03', department: 'A', departmentCode: 'A001', metricId: 'M001', metricName: '指标A', value: 100 })
      ];

      const findings = detectTimeWindowDuplicates(records);

      expect(findings).toHaveLength(1);
      expect(findings[0].description).toContain('3');
      expect(findings[0].description).toContain('数值完全相同');
    });

    test('当数值不同时不应该触发', () => {
      const records = [
        new ReportRecord({ id: 'R1', period: '2025-01', department: 'A', departmentCode: 'A001', metricId: 'M001', metricName: '指标A', value: 100 }),
        new ReportRecord({ id: 'R2', period: '2025-02', department: 'A', departmentCode: 'A001', metricId: 'M001', metricName: '指标A', value: 101 }),
        new ReportRecord({ id: 'R3', period: '2025-03', department: 'A', departmentCode: 'A001', metricId: 'M001', metricName: '指标A', value: 102 })
      ];

      const findings = detectTimeWindowDuplicates(records);
      expect(findings).toHaveLength(0);
    });
  });

  describe('detectAllDuplicates', () => {
    test('应该运行所有检测器并返回综合结果', () => {
      const records = [
        // 重复上报数据
        new ReportRecord({ id: 'R1', period: '2025-01', department: 'A', departmentCode: 'A001', metricId: 'M001', metricName: '指标A', value: 100 }),
        new ReportRecord({ id: 'R2', period: '2025-02', department: 'A', departmentCode: 'A001', metricId: 'M001', metricName: '指标A', value: 100 }),
        new ReportRecord({ id: 'R3', period: '2025-03', department: 'A', departmentCode: 'A001', metricId: 'M001', metricName: '指标A', value: 100 }),
        // 项目重复数据
        new ReportRecord({ id: 'R4', projectCode: 'PRJ-001', metricId: 'M002', metricName: '指标B', department: 'B', departmentCode: 'B001', period: '2025-01', value: 200 }),
        new ReportRecord({ id: 'R5', projectCode: 'PRJ-001', metricId: 'M003', metricName: '指标C', department: 'B', departmentCode: 'B001', period: '2025-01', value: 300 })
      ];

      const findings = detectAllDuplicates(records);

      expect(Array.isArray(findings)).toBe(true);
      // 至少应该返回一个发现
      expect(findings.length).toBeGreaterThanOrEqual(1);
    });
  });
});
