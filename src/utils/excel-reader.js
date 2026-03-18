/**
 * Excel读取工具
 * 用于读取Excel和CSV文件，解析GRA上报数据
 */

const ExcelJS = require('exceljs');
const csvParser = require('csv-parser');
const fs = require('fs');
const path = require('path');
const ReportRecord = require('../models/report-record');

/**
 * 读取Excel文件
 * @param {string} filePath - Excel文件路径
 * @returns {Promise<Array>} 上报记录数组
 */
async function readExcelFile(filePath) {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(filePath);

  const records = [];
  const worksheet = workbook.worksheets[0];

  // 读取标题行（第一行）
  const headerRow = worksheet.getRow(1);
  const headers = [];
  headerRow.eachCell((cell, colNumber) => {
    headers.push(cell.value ? cell.value.toString().trim() : `col${colNumber}`);
  });

  // 读取数据行
  for (let rowNumber = 2; rowNumber <= worksheet.rowCount; rowNumber++) {
    const row = worksheet.getRow(rowNumber);
    const recordData = {};

    headers.forEach((header, index) => {
      const cell = row.getCell(index + 1);
      let value = cell.value;

      // 根据单元格类型转换值
      if (cell.type === ExcelJS.ValueType.Number) {
        value = Math.floor(value);
      } else if (cell.type === ExcelJS.ValueType.String) {
        value = value ? value.toString().trim() : '';
      } else if (cell.type === ExcelJS.ValueType.Date) {
        value = cell.date.toISOString().split('T')[0];
      }

      recordData[header] = value;
    });

    // 构造 ReportRecord
    try {
      const record = new ReportRecord({
        id: recordData.id || `REC-${rowNumber}`,
        period: recordData.period || recordData['上报周期'],
        department: recordData.department || recordData['部门'] || recordData['科室'],
        departmentCode: recordData.departmentCode || recordData['部门编码'] || recordData['科室编码'],
        metricId: recordData.metricId || recordData['指标ID'] || recordData['指标ID'],
        metricName: recordData.metricName || recordData['指标名称'] || recordData['指标名'],
        projectCode: recordData.projectCode || recordData['项目编码'] || recordData['项目ID'],
        value: recordData.value ? parseFloat(recordData.value) : 0,
        timestamp: recordData.timestamp || recordData['上报时间'],
        version: recordData.version ? parseInt(recordData.version) : 1,
        status: recordData.status || recordData['状态'] || '已提交'
      });
      records.push(record);
    } catch (error) {
      console.warn(`第 ${rowNumber} 行数据解析失败:`, error.message);
    }
  }

  return records;
}

/**
 * 读取CSV文件
 * @param {string} filePath - CSV文件路径
 * @returns {Promise<Array>} 上报记录数组
 */
async function readCsvFile(filePath) {
  return new Promise((resolve, reject) => {
    const records = [];
    const rows = [];

    fs.createReadStream(filePath)
      .pipe(csvParser())
      .on('headers', (headers) => {
        // 标准化 headers
        const normalizedHeaders = headers.map(h => h.trim().toLowerCase());
      })
      .on('data', (row) => {
        rows.push(row);
      })
      .on('end', () => {
        rows.forEach((row, index) => {
          try {
            const recordData = {};

            // 遍历行中的每个字段
            Object.keys(row).forEach(key => {
              const normalizedKey = key.trim().toLowerCase();
              const value = row[key] ? row[key].trim() : '';

              // 建立字段映射
              if (normalizedKey === 'id' || normalizedKey === '记录id') {
                recordData.id = value;
              } else if (normalizedKey === 'period' || normalizedKey === '上报周期') {
                recordData.period = value;
              } else if (normalizedKey === 'department' || normalizedKey === '部门' || normalizedKey === '科室') {
                recordData.department = value;
              } else if (normalizedKey === 'departmentcode' || normalizedKey === '部门编码' || normalizedKey === '科室编码') {
                recordData.departmentCode = value;
              } else if (normalizedKey === 'metricid' || normalizedKey === '指标id') {
                recordData.metricId = value;
              } else if (normalizedKey === 'metricname' || normalizedKey === '指标名称' || normalizedKey === '指标名') {
                recordData.metricName = value;
              } else if (normalizedKey === 'projectcode' || normalizedKey === '项目编码' || normalizedKey === '项目id') {
                recordData.projectCode = value;
              } else if (normalizedKey === 'value' || normalizedKey === '数值') {
                recordData.value = parseFloat(value) || 0;
              } else if (normalizedKey === 'timestamp' || normalizedKey === '上报时间') {
                recordData.timestamp = value;
              } else if (normalizedKey === 'version' || normalizedKey === '版本') {
                recordData.version = parseInt(value) || 1;
              } else if (normalizedKey === 'status' || normalizedKey === '状态') {
                recordData.status = value;
              }
            });

            const record = new ReportRecord({
              id: recordData.id || `REC-${index + 1}`,
              period: recordData.period,
              department: recordData.department,
              departmentCode: recordData.departmentCode,
              metricId: recordData.metricId,
              metricName: recordData.metricName,
              projectCode: recordData.projectCode,
              value: recordData.value,
              timestamp: recordData.timestamp,
              version: recordData.version,
              status: recordData.status || '已提交'
            });

            records.push(record);
          } catch (error) {
            console.warn(`第 ${index + 1} 行数据解析失败:`, error.message);
          }
        });

        resolve(records);
      })
      .on('error', (error) => {
        reject(error);
      });
  });
}

/**
 * 读取JSON文件
 * @param {string} filePath - JSON文件路径
 * @returns {Promise<Array>} 上报记录数组
 */
async function readJsonFile(filePath) {
  const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));

  // 处理不同格式的JSON数据
  let recordsData = [];

  if (Array.isArray(data)) {
    recordsData = data;
  } else if (data.records && Array.isArray(data.records)) {
    recordsData = data.records;
  } else if (data.data && Array.isArray(data.data)) {
    recordsData = data.data;
  }

  return recordsData.map((recordData, index) => {
    return new ReportRecord({
      id: recordData.id || `REC-${index + 1}`,
      period: recordData.period,
      department: recordData.department,
      departmentCode: recordData.departmentCode,
      metricId: recordData.metricId,
      metricName: recordData.metricName,
      projectCode: recordData.projectCode,
      value: recordData.value,
      timestamp: recordData.timestamp,
      version: recordData.version || 1,
      status: recordData.status || '已提交'
    });
  });
}

/**
 * 导入数据文件
 * @param {string} filePath - 文件路径
 * @returns {Promise<Array>} 上报记录数组
 */
async function importDataFile(filePath) {
  const ext = path.extname(filePath).toLowerCase();

  switch (ext) {
    case '.xlsx':
    case '.xls':
      return await readExcelFile(filePath);
    case '.csv':
      return await readCsvFile(filePath);
    case '.json':
      return await readJsonFile(filePath);
    default:
      throw new Error(`不支持的文件格式: ${ext}`);
  }
}

/**
 * 获取文件预览数据（前N行）
 * @param {string} filePath - 文件路径
 * @param {number} rowCount - 预览行数
 * @returns {Promise<Object>} 包含标题和数据的预览
 */
async function getDataPreview(filePath, rowCount = 5) {
  const ext = path.extname(filePath).toLowerCase();

  let rawRecords = [];

  if (ext === '.csv') {
    rawRecords = await new Promise((resolve, reject) => {
      const records = [];
      fs.createReadStream(filePath)
        .pipe(csvParser())
        .on('data', (row) => {
          records.push(row);
          if (records.length >= rowCount) reject(new Error('CANCEL'));
        })
        .on('end', () => resolve(records))
        .on('error', reject);
    }).catch(err => {
      if (err.message !== 'CANCEL') throw err;
      return [];
    });
  } else if (ext === '.json') {
    const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    rawRecords = Array.isArray(data) ? data.slice(0, rowCount) : (data.records || data.data || []).slice(0, rowCount);
  } else {
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.readFile(filePath);
    const worksheet = workbook.worksheets[0];

    for (let rowNumber = 2; rowNumber <= Math.min(worksheet.rowCount, rowCount + 1); rowNumber++) {
      const row = worksheet.getRow(rowNumber);
      const rowData = {};
      row.eachCell((cell, colNumber) => {
        rowData[`col${colNumber}`] = cell.value;
      });
      rawRecords.push(rowData);
    }
  }

  return {
    preview: rawRecords,
    recordCount: rawRecords.length
  };
}

module.exports = {
  readExcelFile,
  readCsvFile,
  readJsonFile,
  importDataFile,
  getDataPreview
};
