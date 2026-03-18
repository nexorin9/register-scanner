/**
 * 导出路发模块
 * 处理效率报告导出
 */

const express = require('express');
const router = express.Router();

// 导出为Excel
router.get('/excel', (req, res) => {
  res.json({ message: 'Export Excel endpoint - to be implemented' });
});

// 导出为CSV
router.get('/csv', (req, res) => {
  res.json({ message: 'Export CSV endpoint - to be implemented' });
});

// 导出为JSON
router.get('/json', (req, res) => {
  res.json({ message: 'Export JSON endpoint - to be implemented' });
});

module.exports = router;
