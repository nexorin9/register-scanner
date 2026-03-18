/**
 * 逻辑矛盾检测规则单元测试
 */

const {
  detectAllLogicConflicts,
  detectExtremeFluctuation,
  detectLogicRelationships,
  detectYoYMoM,
  detectNegativeValues
} = require('../../src/rules/logic-checker');
const Finding = require('../../src/models/finding');
const ReportRecord = require('../../src/models/report-record');

describe('逻辑矛盾检测规则', () => {
  describe('detectExtremeFluctuation', () => {
    test('应该检测到增长超过100%的异常波动', () => {
      const records = [
        new ReportRecord({ id: 'R1', period: '2025-01', department: 'A', departmentCode: 'A001', metricId: 'M001', metricName: '指标A', value: 100 }),
        new ReportRecord({ id: 'R2', period: '2025-02', department: 'A', departmentCode: 'A001', metricId: 'M001', metricName: '指标A', value: 250 }) // 增长150%
      ];

      const findings = detectExtremeFluctuation(records);

      expect(findings).toHaveLength(1);
      expect(findings[0].type).toBe(Finding.TYPES.LOGIC_CONFLICT);
      expect(findings[0].severity).toBe(Finding.SEVERITIES.HIGH);
      expect(findings[0].description).toContain('150');
    });

    test('应该检测到下降超过100%的异常波动', () => {
      const records = [
        new ReportRecord({ id: 'R1', period: '2025-01', department: 'A', departmentCode: 'A001', metricId: 'M001', metricName: '指标A', value: 100 }),
        new ReportRecord({ id: 'R2', period: '2025-02', department: 'A', departmentCode: 'A001', metricId: 'M001', metricName: '指标A', value: -50 }) // 下降150%
      ];

      const findings = detectExtremeFluctuation(records);

      expect(findings).toHaveLength(1);
      expect(findings[0].description).toContain('下降');
    });

    test('不应该检测正常波动', () => {
      const records = [
        new ReportRecord({ id: 'R1', period: '2025-01', department: 'A', departmentCode: 'A001', metricId: 'M001', metricName: '指标A', value: 100 }),
        new ReportRecord({ id: 'R2', period: '2025-02', department: 'A', departmentCode: 'A001', metricId: 'M001', metricName: '指标A', value: 120 }) // 只增长20%
      ];

      const findings = detectExtremeFluctuation(records);
      expect(findings).toHaveLength(0);
    });

    test('应该处理空输入', () => {
      const findings = detectExtremeFluctuation([]);
      expect(findings).toEqual([]);
    });
  });

  describe('detectLogicRelationships', () => {
    test('应该检测到总收入不等于门诊加住院的情况', () => {
      const records = [
        new ReportRecord({ id: 'R1', period: '2025-01', department: 'A', departmentCode: 'A001', metricId: 'M002', metricName: '门诊收入', value: 1000 }),
        new ReportRecord({ id: 'R2', period: '2025-01', department: 'A', departmentCode: 'A001', metricId: 'M003', metricName: '住院收入', value: 2000 }),
        new ReportRecord({ id: 'R3', period: '2025-01', department: 'A', departmentCode: 'A001', metricId: 'M004', metricName: '总收入', value: 4000 }) // 应该是3000
      ];

      const metrics = [
        { id: 'M001', name: '门诊人次' },
        { id: 'M002', name: '门诊收入', relatedMetrics: ['M001', 'M004'] },
        { id: 'M003', name: '住院收入', relatedMetrics: ['M007', 'M004'] },
        { id: 'M004', name: '总收入', relatedMetrics: ['M002', 'M003'] }
      ];

      const findings = detectLogicRelationships(records, metrics);

      expect(findings).toHaveLength(1);
      expect(findings[0].description).toContain('4000');
      expect(findings[0].description).toContain('≠');
      expect(findings[0].description).toContain('3000');
    });

    test('当总收入正确时不应该触发', () => {
      const records = [
        new ReportRecord({ id: 'R1', period: '2025-01', department: 'A', departmentCode: 'A001', metricId: 'M002', metricName: '门诊收入', value: 1000 }),
        new ReportRecord({ id: 'R2', period: '2025-01', department: 'A', departmentCode: 'A001', metricId: 'M003', metricName: '住院收入', value: 2000 }),
        new ReportRecord({ id: 'R3', period: '2025-01', department: 'A', departmentCode: 'A001', metricId: 'M004', metricName: '总收入', value: 3000 }) // 正确
      ];

      const metrics = [
        { id: 'M002', name: '门诊收入' },
        { id: 'M003', name: '住院收入' },
        { id: 'M004', name: '总收入' }
      ];

      const findings = detectLogicRelationships(records, metrics);
      expect(findings).toHaveLength(0);
    });

    test('当缺少门诊或住院记录时不应该触发', () => {
      const records = [
        new ReportRecord({ id: 'R1', period: '2025-01', department: 'A', departmentCode: 'A001', metricId: 'M002', metricName: '门诊收入', value: 1000 }),
        new ReportRecord({ id: 'R2', period: '2025-01', department: 'A', departmentCode: 'A001', metricId: 'M004', metricName: '总收入', value: 3000 })
        // 缺少住院收入记录
      ];

      const metrics = [
        { id: 'M002', name: '门诊收入' },
        { id: 'M004', name: '总收入' }
      ];

      const findings = detectLogicRelationships(records, metrics);
      expect(findings).toHaveLength(0);
    });
  });

  describe('detectYoYMoM', () => {
    test('应该检测到环比变化超过阈值', () => {
      const records = [
        new ReportRecord({ id: 'R1', period: '2025-01', department: 'A', departmentCode: 'A001', metricId: 'M001', metricName: '指标A', value: 100 }),
        new ReportRecord({ id: 'R2', period: '2025-02', department: 'A', departmentCode: 'A001', metricId: 'M001', metricName: '指标A', value: 150 }) // 环比50%
      ];

      const findings = detectYoYMoM(records, { momThreshold: 30 });

      expect(findings).toHaveLength(1);
      expect(findings[0].description).toContain('环比');
      expect(findings[0].description).toContain('50');
    });

    test('当环比变化正常时不应该触发', () => {
      const records = [
        new ReportRecord({ id: 'R1', period: '2025-01', department: 'A', departmentCode: 'A001', metricId: 'M001', metricName: '指标A', value: 100 }),
        new ReportRecord({ id: 'R2', period: '2025-02', department: 'A', departmentCode: 'A001', metricId: 'M001', metricName: '指标A', value: 110 }) // 环比10%
      ];

      const findings = detectYoYMoM(records, { momThreshold: 30 });
      expect(findings).toHaveLength(0);
    });

    test('应该处理空输入', () => {
      const findings = detectYoYMoM([]);
      expect(findings).toEqual([]);
    });
  });

  describe('detectNegativeValues', () => {
    test('应该检测到负值并标记', () => {
      const records = [
        new ReportRecord({ id: 'R1', period: '2025-01', department: 'A', departmentCode: 'A001', metricId: 'M001', metricName: '指标A', value: -100 }),
        new ReportRecord({ id: 'R2', period: '2025-01', department: 'A', departmentCode: 'A001', metricId: 'M002', metricName: '指标B', value: 100 })
      ];

      const findings = detectNegativeValues(records);

      expect(findings).toHaveLength(1);
      expect(findings[0].description).toContain('负值');
      expect(findings[0].description).toContain('-100');
    });

    test('当指标在允许列表中时不应该触发', () => {
      const records = [
        new ReportRecord({ id: 'R1', period: '2025-01', department: 'A', departmentCode: 'A001', metricId: 'M001', metricName: '指标A', value: -100 })
      ];

      const findings = detectNegativeValues(records, { acceptableMetrics: ['M001'] });
      expect(findings).toHaveLength(0);
    });

    test('应该处理空输入', () => {
      const findings = detectNegativeValues([]);
      expect(findings).toEqual([]);
    });
  });

  describe('detectAllLogicConflicts', () => {
    test('应该运行所有检测器', () => {
      const records = [
        new ReportRecord({ id: 'R1', period: '2025-01', department: 'A', departmentCode: 'A001', metricId: 'M001', metricName: '指标A', value: 100 }),
        new ReportRecord({ id: 'R2', period: '2025-02', department: 'A', departmentCode: 'A001', metricId: 'M001', metricName: '指标A', value: 500 }), // 异常波动
        new ReportRecord({ id: 'R3', period: '2025-01', department: 'A', departmentCode: 'A001', metricId: 'M002', metricName: '指标B', value: -50 }) // 负值
      ];

      const metrics = [
        { id: 'M001', name: '指标A' },
        { id: 'M002', name: '指标B' }
      ];

      const findings = detectAllLogicConflicts(records, metrics);

      expect(Array.isArray(findings)).toBe(true);
    });
  });
});
