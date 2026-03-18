/**
 * 创建示例数据文件
 * 生成 sample-upload.xlsx, sample-upload.csv, sample-upload.json
 * 包含典型问题：重复上报、逻辑矛盾、频繁修改
 */

const ExcelJS = require('exceljs');
const fs = require('fs');
const path = require('path');

// 示例数据 - 包含典型问题
const sampleData = {
  header: ['科室', '科室编码', '指标名称', '指标ID', '周期', '数值', '项目编码', '上报时间', '版本', '状态'],
  records: [
    // 问题1：重复上报 - 同一科室同一指标连续多期几乎不变（门诊部M001）
    { dept: '门诊部', deptCode: 'OP-001', metric: '门诊人次', metricId: 'M001', period: '2025-01', value: 15230, project: 'PRJ-2025-001', time: '2025-02-05 10:30:00', version: 1, status: '已提交' },
    { dept: '门诊部', deptCode: 'OP-001', metric: '门诊人次', metricId: 'M001', period: '2025-02', value: 15235, project: 'PRJ-2025-001', time: '2025-03-05 14:20:00', version: 1, status: '已提交' },
    { dept: '门诊部', deptCode: 'OP-001', metric: '门诊人次', metricId: 'M001', period: '2025-03', value: 15240, project: 'PRJ-2025-001', time: '2025-04-05 09:15:00', version: 1, status: '已提交' },

    // 问题2：逻辑矛盾 - 总收入 not equal 门诊收入 + 住院收入 (10500000 vs 12799000)
    { dept: '财务科', deptCode: 'FIN-001', metric: '门诊收入', metricId: 'M002', period: '2025-01', value: 4569000, project: 'PRJ-2025-002', time: '2025-02-10 11:00:00', version: 1, status: '已提交' },
    { dept: '财务科', deptCode: 'FIN-001', metric: '住院收入', metricId: 'M003', period: '2025-01', value: 8230000, project: 'PRJ-2025-002', time: '2025-02-10 11:05:00', version: 1, status: '已提交' },
    { dept: '财务科', deptCode: 'FIN-001', metric: '总收入', metricId: 'M004', period: '2025-01', value: 10500000, project: 'PRJ-2025-002', time: '2025-02-10 11:10:00', version: 1, status: '已提交' },

    // 问题3：频繁修改 - 同一数据版本号跳跃 (药房M005在2025-02修改4次)
    { dept: '药房', deptCode: 'PHARM-001', metric: '药品收入', metricId: 'M005', period: '2025-02', value: 3200000, project: 'PRJ-2025-003', time: '2025-03-10 16:30:00', version: 1, status: '已提交' },
    { dept: '药房', deptCode: 'PHARM-001', metric: '药品收入', metricId: 'M005', period: '2025-02', value: 3500000, project: 'PRJ-2025-003', time: '2025-03-12 10:20:00', version: 2, status: '已提交' },
    { dept: '药房', deptCode: 'PHARM-001', metric: '药品收入', metricId: 'M005', period: '2025-02', value: 3150000, project: 'PRJ-2025-003', time: '2025-03-14 14:45:00', version: 3, status: '已提交' },
    { dept: '药房', deptCode: 'PHARM-001', metric: '药品收入', metricId: 'M005', period: '2025-02', value: 3250000, project: 'PRJ-2025-003', time: '2025-03-16 09:30:00', version: 4, status: '已提交' },

    // 问题4：异常波动 - 检查检验人次增长超过100% (8500 -> 42500)
    { dept: '检验科', deptCode: 'LAB-001', metric: '检查检验人次', metricId: 'M006', period: '2025-01', value: 8500, project: 'PRJ-2025-004', time: '2025-02-08 08:45:00', version: 1, status: '已提交' },
    { dept: '检验科', deptCode: 'LAB-001', metric: '检查检验人次', metricId: 'M006', period: '2025-02', value: 42500, project: 'PRJ-2025-004', time: '2025-03-08 09:00:00', version: 1, status: '已提交' },

    // 正常数据 - 住院部出院人数（连续增长，合理）
    { dept: '住院部', deptCode: 'IP-001', metric: '出院人数', metricId: 'M007', period: '2025-01', value: 1250, project: 'PRJ-2025-005', time: '2025-02-15 10:00:00', version: 1, status: '已提交' },
    { dept: '住院部', deptCode: 'IP-001', metric: '出院人数', metricId: 'M007', period: '2025-02', value: 1260, project: 'PRJ-2025-005', time: '2025-03-15 10:30:00', version: 1, status: '已提交' },
    { dept: '住院部', deptCode: 'IP-001', metric: '出院人数', metricId: 'M007', period: '2025-03', value: 1270, project: 'PRJ-2025-005', time: '2025-04-15 11:00:00', version: 1, status: '已提交' },

    // 额外数据 - 财务科2月数据（用于验证逻辑关系）
    { dept: '财务科', deptCode: 'FIN-001', metric: '门诊收入', metricId: 'M002', period: '2025-02', value: 4680000, project: 'PRJ-2025-002', time: '2025-03-10 11:00:00', version: 1, status: '已提交' },
    { dept: '财务科', deptCode: 'FIN-001', metric: '住院收入', metricId: 'M003', period: '2025-02', value: 8450000, project: 'PRJ-2025-002', time: '2025-03-10 11:05:00', version: 1, status: '已提交' },
    { dept: '财务科', deptCode: 'FIN-001', metric: '总收入', metricId: 'M004', period: '2025-02', value: 13130000, project: 'PRJ-2025-002', time: '2025-03-10 11:10:00', version: 1, status: '已提交' },
  ]
};

// 创建 Excel 文件
function createExcelFile() {
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet('上报数据');

  // 添加标题行
  worksheet.addRow(sampleData.header);

  // 设置标题行样式（加粗）
  const headerRow = worksheet.getRow(1);
  headerRow.font = { bold: true };
  headerRow.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'E0F7FA' }
  };

  // 添加数据行
  sampleData.records.forEach(record => {
    worksheet.addRow([
      record.dept,
      record.deptCode,
      record.metric,
      record.metricId,
      record.period,
      record.value,
      record.project,
      record.time,
      record.version,
      record.status
    ]);
  });

  // 设置列宽
  worksheet.columns = [
    { header: '科室', key: 'dept', width: 10 },
    { header: '科室编码', key: 'deptCode', width: 12 },
    { header: '指标名称', key: 'metric', width: 14 },
    { header: '指标ID', key: 'metricId', width: 10 },
    { header: '周期', key: 'period', width: 10 },
    { header: '数值', key: 'value', width: 14 },
    { header: '项目编码', key: 'project', width: 16 },
    { header: '上报时间', key: 'time', width: 20 },
    { header: '版本', key: 'version', width: 8 },
    { header: '状态', key: 'status', width: 10 }
  ];

  // 保存文件
  const filePath = path.join(__dirname, '../data/sample-upload.xlsx');
  workbook.xlsx.writeFile(filePath)
    .then(() => {
      console.log(`Excel 文件创建成功: ${filePath}`);
    })
    .catch(err => {
      console.error('创建 Excel 文件失败:', err);
      process.exit(1);
    });
}

// 创建 CSV 文件
function createCsvFile() {
  // CSV 格式 - 使用逗号分隔
  const header = sampleData.header.join(',');
  const rows = sampleData.records.map(record =>
    `${record.dept},${record.deptCode},${record.metric},${record.metricId},${record.period},${record.value},${record.project},${record.time},${record.version},${record.status}`
  );

  const csvContent = [header, ...rows].join('\n');
  const filePath = path.join(__dirname, '../data/sample-upload.csv');

  fs.writeFileSync(filePath, csvContent, 'utf8');
  console.log(`CSV 文件创建成功: ${filePath}`);
}

// 创建 JSON 文件
function createJsonFile() {
  // JSON 格式 - 直接导出数据
  const jsonContent = {
    records: sampleData.records,
    metadata: {
      totalRecords: sampleData.records.length,
      created: new Date().toISOString(),
      description: '示例上报数据 - 包含重复上报、逻辑矛盾、频繁修改等典型问题'
    }
  };

  const filePath = path.join(__dirname, '../data/sample-upload.json');

  fs.writeFileSync(filePath, JSON.stringify(jsonContent, null, 2), 'utf8');
  console.log(`JSON 文件创建成功: ${filePath}`);
}

// 主函数
console.log('开始创建示例数据文件...');
console.log('');

createExcelFile();
createCsvFile();
createJsonFile();

console.log('');
console.log('所有示例数据文件创建完成!');
console.log('');
console.log('典型问题说明:');
console.log('1. 重复上报: 门诊部M001门诊人次连续三期几乎不变 (15230->15235->15240)');
console.log('2. 逻辑矛盾: 财务科M004总收入(10500000) != M002门诊收入(4569000) + M003住院收入(8230000) = 12799000');
console.log('3. 频繁修改: 药房M005药品收入在2025-02修改4次 (版本1->2->3->4)');
console.log('4. 异常波动: 检验科M006检查检验人次从8500激增至42500 (增长400%)');
