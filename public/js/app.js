/**
 * 主应用入口
 * Vue3 + Element Plus 前端应用
 */

const { createApp, ref, computed, onMounted, watch } = Vue;

// API请求工具
const api = {
  baseURL: '',

  async get(path) {
    const response = await fetch(this.baseURL + path);
    return this.handleResponse(response);
  },

  async post(path, data) {
    const response = await fetch(this.baseURL + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    return this.handleResponse(response);
  },

  async postFormData(path, formData) {
    const response = await fetch(this.baseURL + path, {
      method: 'POST',
      body: formData
    });
    return this.handleResponse(response);
  },

  async handleResponse(response) {
    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(error.message || `HTTP ${response.status}`);
    }
    return await response.json();
  }
};

// 全局状态
const state = {
  currentView: ref('upload'),
  uploadHistory: ref([]),
  currentRecords: ref([]),
  currentFindings: ref([]),
  currentMetrics: ref([]),
  loading: ref(false),
  theme: ref('light'),
  themeToggle: ref(true)
};

// 从localStorage加载主题
try {
  const savedTheme = localStorage.getItem('theme');
  if (savedTheme) {
    state.theme.value = savedTheme;
    state.themeToggle.value = savedTheme === 'dark';
  }
} catch (e) {
  console.error('加载主题失败:', e);
}

// 广播主题切换
const emitThemeChange = (theme) => {
  document.dispatchEvent(new CustomEvent('theme-change', { detail: { theme } }));
};

// Vue组件
const AppMain = {
  name: 'AppMain',
  template: `
    <el-container class="app-container">
      <!-- 头部 -->
      <el-header class="app-header">
        <div class="header-content">
          <h1 class="header-title">
            <el-icon :size="24"><IconMenu /></el-icon>
            重复上报扫描仪
          </h1>
          <div class="header-actions">
            <el-button-group>
              <el-button
                :icon="themeToggle ? Sun : Moon"
                @click="toggleTheme"
                circle
                size="small"
              />
            </el-button-group>
          </div>
        </div>
      </el-header>

      <el-container>
        <!-- 侧边栏 -->
        <el-aside width="200px" class="app-sidebar">
          <el-menu
            :default-active="currentView"
            @select="handleNavSelect"
            class="sidebar-menu"
          >
            <el-menu-item index="upload">
              <el-icon><Upload /></el-icon>
              <span>数据上传</span>
            </el-menu-item>
            <el-menu-item index="analyze">
              <el-icon><TrendCharts /></el-icon>
              <span>效率分析</span>
            </el-menu-item>
            <el-menu-item index="findings">
              <el-icon><Warning /></el-icon>
              <span>效率问题</span>
            </el-menu-item>
            <el-menu-item index="export">
              <el-icon><Download /></el-icon>
              <span>导出报告</span>
            </el-menu-item>
          </el-menu>

          <!-- 统计卡片 -->
          <div class="sidebar-stats">
            <div class="stat-item">
              <div class="stat-label">上报批次</div>
              <div class="stat-value">{{ uploadHistory.length }}</div>
            </div>
            <div class="stat-item">
              <div class="stat-label">发现问题</div>
              <div class="stat-value">{{ findingsCount }}</div>
            </div>
            <div class="stat-item">
              <div class="stat-label">重复上报</div>
              <div class="stat-value">{{ duplicateCount }}</div>
            </div>
            <div class="stat-item">
              <div class="stat-label">逻辑矛盾</div>
              <div class="stat-value">{{ logicCount }}</div>
            </div>
            <div class="stat-item">
              <div class="stat-label">频繁修改</div>
              <div class="stat-value">{{ revisionCount }}</div>
            </div>
          </div>
        </el-aside>

        <!-- 主内容区 -->
        <el-main class="app-main">
          <router-view :key="currentView"></router-view>
        </el-main>
      </el-container>
    </el-container>
  `,

  components: {
    // 动态注册路由组件
  },

  setup() {
    const { Upload, Warning, Download, Sun, Moon, Menu as IconMenu, TrendCharts } = EVue;

    const currentView = state.currentView;
    const uploadHistory = computed(() => state.uploadHistory.value);
    const currentRecords = computed(() => state.currentRecords.value);
    const currentFindings = computed(() => state.currentFindings.value);
    const currentMetrics = computed(() => state.currentMetrics.value);
    const loading = state.loading;

    // 统计计算
    const findingsCount = computed(() => currentFindings.value.length);
    const duplicateCount = computed(() =>
      currentFindings.value.filter(f => f.type === 'duplicate').length
    );
    const logicCount = computed(() =>
      currentFindings.value.filter(f => f.type === 'logic_conflict').length
    );
    const revisionCount = computed(() =>
      currentFindings.value.filter(f => f.type === 'frequent_revisions').length
    );

    // 主题处理
    const themeToggle = ref(state.theme.value === 'dark');

    const toggleTheme = () => {
      const newTheme = themeToggle.value ? 'dark' : 'light';
      state.theme.value = newTheme;
      localStorage.setItem('theme', newTheme);
      emitThemeChange(newTheme);
    };

    // 导航处理
    const handleNavSelect = (index) => {
      currentView.value = index;
    };

    // 加载上传历史
    const loadUploadHistory = async () => {
      try {
        const response = await api.get('/api/upload/history');
        state.uploadHistory.value = response.history || [];
      } catch (error) {
        console.error('加载上传历史失败:', error);
      }
    };

    // 组件挂载时加载数据
    onMounted(() => {
      loadUploadHistory();
    });

    return {
      currentView,
      uploadHistory,
      currentRecords,
      currentFindings,
      currentMetrics,
      loading,
      themeToggle,
      findingsCount,
      duplicateCount,
      logicCount,
      revisionCount,
      toggleTheme,
      handleNavSelect,
      // 图标
      Upload,
      Warning,
      Download,
      Sun,
      Moon,
      IconMenu,
      TrendCharts
    };
  }
};

// 路由组件：上传页面
const UploadView = {
  name: 'UploadView',
  template: `
    <div class="view-content">
      <el-card class="upload-card">
        <template #header>
          <div class="card-header">
            <h2><el-icon><Upload /></el-icon> 上传GRA上报数据</h2>
            <el-text type="info">支持Excel (.xlsx, .xls)、CSV、JSON格式</el-text>
          </div>
        </template>

        <el-upload
          :auto-upload="false"
          :show-file-list="false"
          :drag="true"
          accept=".xlsx,.xls,.csv,.json"
          @change="handleFileChange"
          class="upload-area"
        >
          <div class="upload-dragger">
            <el-icon :size="60"><Upload /></el-icon>
            <p>拖拽文件到此处，或点击上传</p>
            <el-text type="info">支持 .xlsx, .xls, .csv, .json</el-text>
          </div>
        </el-upload>

        <div v-if="selectedFile" class="file-info">
          <el-text class="file-name">{{ selectedFile.name }}</el-text>
          <el-text type="info" class="file-size">{{ formatFileSize(selectedFile.size) }}</el-text>
          <el-button type="primary" @click="handleUpload" :loading="loading" class="mt-3">
            开始上传
          </el-button>
        </div>

        <div v-if="uploadResult" class="upload-result">
          <el-alert
            :title="'上传成功：' + uploadResult.recordCount + ' 条记录'"
            type="success"
            :closable="false"
            class="mt-3"
          />

          <el-descriptions :column="2" class="mt-3">
            <el-descriptions-item label="文件名">{{ uploadResult.filename }}</el-descriptions-item>
            <el-descriptions-item label="上传时间">{{ uploadResult.uploadTime }}</el-descriptions-item>
            <el-descriptions-item label="科室数">{{ uploadResult.preview.departments.length }}</el-descriptions-item>
            <el-descriptions-item label="指标数">{{ uploadResult.preview.metrics.length }}</el-descriptions-item>
          </el-descriptions>
        </div>
      </el-card>

      <el-card class="mt-3">
        <template #header>
          <h3>上传历史</h3>
        </template>

        <el-table
          :data="uploadHistory"
          stripe
          style="width: 100%"
          @row-click="handleHistoryClick"
        >
          <el-table-column prop="filename" label="文件名" width="200" />
          <el-table-column prop="recordCount" label="记录数" width="100" />
          <el-table-column prop="uploadTime" label="上传时间" width="180" />
          <el-table-column label="操作" width="100">
            <template #default="scope">
              <el-button
                type="primary"
                size="small"
                @click.stop="handlePreview(scope.row.uploadId)"
              >
                预览
              </el-button>
            </template>
          </el-table-column>
        </el-table>
      </el-card>
    </div>
  `,

  setup() {
    const selectedFile = ref(null);
    const uploadResult = ref(null);
    const loading = state.loading;

    const handleFileChange = (file) => {
      selectedFile.value = file.raw;
      uploadResult.value = null;
    };

    const handleUpload = async () => {
      if (!selectedFile.value) return;

      loading.value = true;
      uploadResult.value = null;

      try {
        const formData = new FormData();
        formData.append('file', selectedFile.value);

        const response = await api.postFormData('/api/upload/excel', formData);

        if (response.success) {
          uploadResult.value = response;
          state.currentRecords.value = response.records || [];
          // 加载分析结果
          await analyzeData();
        }
      } catch (error) {
        ElMessage.error('上传失败: ' + error.message);
      } finally {
        loading.value = false;
      }
    };

    const analyzeData = async () => {
      try {
        const response = await api.post('/api/analyze', {
          records: state.currentRecords.value
        });
        if (response.success) {
          state.currentFindings.value = response.findings || [];
        }
      } catch (error) {
        console.error('分析失败:', error);
      }
    };

    const handleHistoryClick = (row) => {
      // 点击历史记录跳转到分析页面
      state.currentView.value = 'analyze';
    };

    const handlePreview = async (uploadId) => {
      try {
        const response = await api.get(`/api/upload/preview?uploadId=${uploadId}`);
        if (response.success) {
          state.currentRecords.value = response.preview.rows || [];
          state.currentView.value = 'analyze';
        }
      } catch (error) {
        ElMessage.error('加载预览失败');
      }
    };

    const formatFileSize = (bytes) => {
      if (bytes === 0) return '0 B';
      const k = 1024;
      const sizes = ['B', 'KB', 'MB', 'GB'];
      const i = Math.floor(Math.log(bytes) / Math.log(k));
      return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    };

    return {
      selectedFile,
      uploadResult,
      loading,
      handleFileChange,
      handleUpload,
      handleHistoryClick,
      handlePreview,
      formatFileSize
    };
  }
};

// 路由组件：分析页面
const AnalyzeView = {
  name: 'AnalyzeView',
  template: `
    <div class="view-content">
      <el-alert
        v-if="!currentRecords.length"
        title="请先上传数据进行分析"
        type="info"
        show-icon
        class="mb-3"
      />

      <div v-else>
        <!-- 统计卡片 -->
        <el-row :gutter="20" class="mb-3">
          <el-col :span="6">
            <el-card class="stat-card">
              <div class="stat-card-content">
                <el-text type="info">上报批次总数</el-text>
                <div class="stat-value">{{ currentRecords.length }}</div>
              </div>
            </el-card>
          </el-col>
          <el-col :span="6">
            <el-card class="stat-card">
              <div class="stat-card-content">
                <el-text type="info">发现问题数</el-text>
                <div class="stat-value status-danger">{{ findingsCount }}</div>
              </div>
            </el-card>
          </el-col>
          <el-col :span="6">
            <el-card class="stat-card">
              <div class="stat-card-content">
                <el-text type="info">重复上报数</el-text>
                <div class="stat-value status-warning">{{ duplicateCount }}</div>
              </div>
            </el-card>
          </el-col>
          <el-col :span="6">
            <el-card class="stat-card">
              <div class="stat-card-content">
                <el-text type="info">效率得分</el-text>
                <div class="stat-value status-success">{{ efficiencyScore }}</div>
              </div>
            </el-card>
          </el-col>
        </el-row>

        <!-- 效率问题分类 -->
        <el-card class="mb-3">
          <template #header>
            <h3>效率问题分布</h3>
          </template>
          <div ref="chartRef" class="chart-container" style="height: 300px;"></div>
        </el-card>

        <!-- 科室风险排名 -->
        <el-card class="mb-3">
          <template #header>
            <h3>高风险科室TOP5</h3>
          </template>
          <el-table :data="topRiskDepartments" stripe>
            <el-table-column type="index" label="排名" width="60" />
            <el-table-column prop="department" label="科室" />
            <el-table-column prop="issueCount" label="问题数" />
            <el-table-column prop="score" label="风险评分" />
          </el-table>
        </el-card>
      </div>

      <el-button type="primary" @click="runAnalysis" :loading="loading" class="mt-3">
        <el-icon><Refresh /></el-icon>
        重新分析数据
      </el-button>
    </div>
  `,

  props: ['records', 'findings'],
  emits: ['analysis-complete'],

  setup(props) {
    const chartRef = ref(null);
    const chart = ref(null);

    const currentRecords = computed(() => props.records || []);
    const currentFindings = computed(() => props.findings || []);

    const findingsCount = computed(() => currentFindings.value.length);
    const duplicateCount = computed(() =>
      currentFindings.value.filter(f => f.type === 'duplicate').length
    );
    const logicCount = computed(() =>
      currentFindings.value.filter(f => f.type === 'logic_conflict').length
    );
    const revisionCount = computed(() =>
      currentFindings.value.filter(f => f.type === 'frequent_revisions').length
    );

    const efficiencyScore = computed(() => {
      const total = currentRecords.value.length;
      if (total === 0) return 100;

      const issues = currentFindings.value.length;
      const score = Math.max(0, 100 - (issues / total) * 100);
      return Math.round(score);
    });

    const topRiskDepartments = computed(() => {
      const deptIssues = new Map();

      currentFindings.value.forEach(f => {
        f.involvedRecords.forEach(recordId => {
          const record = currentRecords.value.find(r => r.id === recordId);
          if (record) {
            if (!deptIssues.has(record.department)) {
              deptIssues.set(record.department, { count: 0, recordIds: [] });
            }
            deptIssues.get(record.department).count++;
            deptIssues.get(record.department).recordIds.push(record.id);
          }
        });
      });

      return Array.from(deptIssues.entries())
        .map(([dept, data]) => ({
          department: dept,
          issueCount: data.count,
          score: Math.min(100, data.count * 20)
        }))
        .sort((a, b) => b.score - a.score)
        .slice(0, 5);
    });

    const runAnalysis = () => {
      if (currentRecords.value.length === 0) {
        ElMessage.warning('请先上传数据');
        return;
      }
      ElMessage.info('重新分析功能开发中...');
    };

    // ECharts图表初始化
    onMounted(() => {
      if (chartRef.value) {
        chart.value = echarts.init(chartRef.value);
        updateChart();
      }
    });

    watch([currentFindings], updateChart);

    const updateChart = () => {
      if (!chart.value) return;

      const types = ['duplicate', 'logic_conflict', 'frequent_revisions'];
      const typeNames = ['重复上报', '逻辑矛盾', '频繁修改'];
      const counts = types.map(type =>
        currentFindings.value.filter(f => f.type === type).length
      );

      const option = {
        title: {
          text: '效率问题类型分布',
          left: 'center'
        },
        tooltip: {
          trigger: 'item',
          formatter: '{a} <br/>{b}: {c} ({d}%)'
        },
        series: [
          {
            name: '效率问题类型',
            type: 'pie',
            radius: ['40%', '70%'],
            avoidLabelOverlap: false,
            itemStyle: {
              borderRadius: 10,
              borderColor: '#fff',
              borderWidth: 2
            },
            label: {
              show: false
            },
            data: types.map((type, index) => ({
              value: counts[index],
              name: typeNames[index],
              itemStyle: { color: getColorByType(type) }
            }))
          }
        ]
      };

      chart.value.setOption(option);
    };

    const getColorByType = (type) => {
      const colors = {
        duplicate: '#409eff',
        logic_conflict: '#f56c6c',
        frequent_revisions: '#e6a23c'
      };
      return colors[type] || '#909399';
    };

    return {
      chartRef,
      currentRecords,
      currentFindings,
      findingsCount,
      duplicateCount,
      logicCount,
      revisionCount,
      efficiencyScore,
      topRiskDepartments,
      runAnalysis
    };
  }
};

// 路由组件：效率问题页面
const FindingsView = {
  name: 'FindingsView',
  template: `
    <div class="view-content">
      <el-card>
        <template #header>
          <div class="card-header">
            <h2><el-icon><Warning /></el-icon> 效率问题列表</h2>
            <el-space>
              <el-select v-model="filterType" placeholder="问题类型" clearable @change="handleFilterChange">
                <el-option label="所有类型" value="" />
                <el-option label="重复上报" value="duplicate" />
                <el-option label="逻辑矛盾" value="logic_conflict" />
                <el-option label="频繁修改" value="frequent_revisions" />
              </el-select>
              <el-input
                v-model="searchText"
                placeholder="搜索"
                clearable
                style="width: 200px"
                @input="handleFilterChange"
              />
            </el-space>
          </div>
        </template>

        <el-table
          :data="filteredFindings"
          stripe
          style="width: 100%"
          @row-click="handleRowClick"
        >
          <el-table-column prop="id" label="ID" width="80" />
          <el-table-column prop="type" label="问题类型" width="120">
            <template #default="scope">
              <el-tag :type="getTypeTagColor(scope.row.type)">
                {{ getTypeName(scope.row.type) }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column prop="severity" label="严重程度" width="100">
            <template #default="scope">
              <el-tag :type="getSeverityTagColor(scope.row.severity)">
                {{ getSeverityName(scope.row.severity) }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column prop="description" label="问题描述" />
          <el-table-column prop="detectedAt" label="检测时间" width="180" />
          <el-table-column label="状态" width="100">
            <template #default="scope">
              <el-tag type="info">{{ getStatusName(scope.row.status) }}</el-tag>
            </template>
          </el-table-column>
        </el-table>

        <!-- 问题详情弹窗 -->
        <el-dialog
          v-model="showDetailDialog"
          title="问题详情"
          width="600px"
        >
          <div v-if="selectedFinding">
            <el-form label-position="left" label-width="100px">
              <el-form-item label="问题ID">
                <el-text>{{ selectedFinding.id }}</el-text>
              </el-form-item>
              <el-form-item label="问题类型">
                <el-text>{{ getTypeName(selectedFinding.type) }}</el-text>
              </el-form-item>
              <el-form-item label="严重程度">
                <el-text>{{ getSeverityName(selectedFinding.severity) }}</el-text>
              </el-form-item>
              <el-form-item label="问题描述">
                <el-text>{{ selectedFinding.description }}</el-text>
              </el-form-item>
              <el-form-item label="涉及记录">
                <el-text>{{ selectedFinding.involvedRecords.length }} 条</el-text>
              </el-form-item>
              <el-form-item label="检测时间">
                <el-text>{{ selectedFinding.detectedAt }}</el-text>
              </el-form-item>
              <el-form-item label="状态">
                <el-text>{{ selectedFinding.status }}</el-text>
              </el-form-item>
            </el-form>

            <el-descriptions title="详情数据" :column="1" class="mt-3">
              <el-descriptions-item v-for="(record, idx) in selectedFinding.details.records" :key="idx">
                <div class="record-item">
                  <el-text class="record-period">{{ record.period }}</el-text>
                  <el-text class="record-dept">{{ record.department }}</el-text>
                  <el-text class="record-metric">{{ record.metricName }}</el-text>
                  <el-text class="record-value">值: {{ record.value }}</el-text>
                </div>
              </el-descriptions-item>
            </el-descriptions>

            <div class="detail-actions mt-3">
              <el-button type="success" @click="handleResolveFinding">标记已处理</el-button>
              <el-button type="info" @click="handleConfirmFinding">确认问题</el-button>
            </div>
          </div>
          <div v-else>
            <el-empty description="请选择一个问题查看详情" />
          </div>
        </el-dialog>
      </el-card>
    </div>
  `,

  setup() {
    const filterType = ref('');
    const searchText = ref('');
    const showDetailDialog = ref(false);
    const selectedFinding = ref(null);
    const currentFindings = state.currentFindings;

    const filteredFindings = computed(() => {
      return currentFindings.value.filter(finding => {
        if (filterType.value && finding.type !== filterType.value) return false;
        if (searchText.value) {
          const text = searchText.value.toLowerCase();
          return (
            finding.description.toLowerCase().includes(text) ||
            finding.id.toLowerCase().includes(text)
          );
        }
        return true;
      });
    });

    const handleFilterChange = () => {
      // 筛选逻辑
    };

    const handleRowClick = (finding) => {
      selectedFinding.value = finding;
      showDetailDialog.value = true;
    };

    const handleConfirmFinding = () => {
      if (selectedFinding.value) {
        selectedFinding.value.confirm();
        ElMessage.success('问题已确认');
      }
    };

    const handleResolveFinding = () => {
      if (selectedFinding.value) {
        selectedFinding.value.resolve('user', '已确认并处理');
        ElMessage.success('问题已标记为已处理');
      }
    };

    const getTypeName = (type) => {
      const types = {
        duplicate: '重复上报',
        logic_conflict: '逻辑矛盾',
        frequent_revisions: '频繁修改'
      };
      return types[type] || type;
    };

    const getSeverityName = (severity) => {
      const severities = {
        low: '低',
        medium: '中',
        high: '高',
        critical: '严重'
      };
      return severities[severity] || severity;
    };

    const getStatusName = (status) => {
      const statuses = {
        pending: '待处理',
        confirmed: '已确认',
        resolved: '已处理'
      };
      return statuses[status] || status;
    };

    const getTypeTagColor = (type) => {
      const colors = {
        duplicate: 'primary',
        logic_conflict: 'danger',
        frequent_revisions: 'warning'
      };
      return colors[type] || 'info';
    };

    const getSeverityTagColor = (severity) => {
      const colors = {
        low: 'success',
        medium: 'warning',
        high: 'danger',
        critical: 'danger'
      };
      return colors[severity] || 'info';
    };

    return {
      filterType,
      searchText,
      showDetailDialog,
      selectedFinding,
      currentFindings,
      filteredFindings,
      handleFilterChange,
      handleRowClick,
      handleConfirmFinding,
      handleResolveFinding,
      getTypeName,
      getSeverityName,
      getStatusName,
      getTypeTagColor,
      getSeverityTagColor
    };
  }
};

// 路由组件：导出页面
const ExportView = {
  name: 'ExportView',
  template: `
    <div class="view-content">
      <el-card>
        <template #header>
          <div class="card-header">
            <h2><el-icon><Download /></el-icon> 导出效率报告</h2>
            <el-text type="info">选择导出格式</el-text>
          </div>
        </template>

        <el-row :gutter="20">
          <el-col :span="8">
            <el-card class="export-option" @click="handleExport('xlsx')">
              <div class="export-icon">
                <el-icon :size="40"><Excel /></el-icon>
              </div>
              <h4>Excel格式 (.xlsx)</h4>
              <el-text type="info">包含完整数据和图表</el-text>
            </el-card>
          </el-col>
          <el-col :span="8">
            <el-card class="export-option" @click="handleExport('csv')">
              <div class="export-icon">
                <el-icon :size="40"><Document /></el-icon>
              </div>
              <h4>CSV格式 (.csv)</h4>
              <el-text type="info">纯数据表格格式</el-text>
            </el-card>
          </el-col>
          <el-col :span="8">
            <el-card class="export-option" @click="handleExport('json')">
              <div class="export-icon">
                <el-icon :size="40"><Platform /></el-icon>
              </div>
              <h4>JSON格式 (.json)</h4>
              <el-text type="info">结构化数据格式</el-text>
            </el-card>
          </el-col>
        </el-card>

        <el-card class="mt-3">
          <template #header>
            <h3>报告统计</h3>
          </template>
          <el-descriptions :column="2">
            <el-descriptions-item label="上报批次总数">{{ currentRecords.length }}</el-descriptions-item>
            <el-descriptions-item label="发现问题总数">{{ findingsCount }}</el-descriptions-item>
            <el-descriptions-item label="重复上报数">{{ duplicateCount }}</el-descriptions-item>
            <el-descriptions-item label="逻辑矛盾数">{{ logicCount }}</el-descriptions-item>
            <el-descriptions-item label="频繁修改数">{{ revisionCount }}</el-descriptions-item>
            <el-descriptions-item label="效率得分">{{ efficiencyScore }}</el-descriptions-item>
          </el-descriptions>
        </el-card>
      </el-card>
    </div>
  `,

  setup() {
    const currentRecords = computed(() => state.currentRecords.value);
    const currentFindings = computed(() => state.currentFindings.value);

    const findingsCount = computed(() => currentFindings.value.length);
    const duplicateCount = computed(() =>
      currentFindings.value.filter(f => f.type === 'duplicate').length
    );
    const logicCount = computed(() =>
      currentFindings.value.filter(f => f.type === 'logic_conflict').length
    );
    const revisionCount = computed(() =>
      currentFindings.value.filter(f => f.type === 'frequent_revisions').length
    );
    const efficiencyScore = computed(() => {
      const total = currentRecords.value.length;
      if (total === 0) return 0;
      const issues = currentFindings.value.length;
      return Math.max(0, 100 - (issues / total) * 100);
    });

    const handleExport = async (format) => {
      try {
        const response = await api.get(`/api/export/${format}?format=${format}`);
        if (response.success) {
          const blob = new Blob([response.data], { type: response.contentType });
          const url = window.URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = ` GRA效率报告.${format}`;
          a.click();
          window.URL.revokeObjectURL(url);
          ElMessage.success('导出成功');
        }
      } catch (error) {
        ElMessage.error('导出失败: ' + error.message);
      }
    };

    return {
      currentRecords,
      currentFindings,
      findingsCount,
      duplicateCount,
      logicCount,
      revisionCount,
      efficiencyScore,
      handleExport
    };
  }
};

// 创建Vue应用
const app = createApp(AppMain);

// 注册全局组件
app.component('UploadView', UploadView);
app.component('AnalyzeView', AnalyzeView);
app.component('FindingsView', FindingsView);
app.component('ExportView', ExportView);

// 注册全局组件（图标的别名）
app.component('IconMenu', EVue.Menu);

// 挂载应用
const vm = app.mount('#app');

// 主题监听
document.addEventListener('theme-change', (e) => {
  const body = document.body;
  if (e.detail.theme === 'dark') {
    body.classList.add('dark-theme');
    body.classList.remove('light-theme');
  } else {
    body.classList.add('light-theme');
    body.classList.remove('dark-theme');
  }
});

// 初始化主题
emitThemeChange(state.theme.value);
