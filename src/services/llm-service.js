/**
 * AI辅助分析服务
 * 使用LLM生成效率问题原因分析和改进建议
 */

const https = require('https');
const http = require('http');

/**
 * AI服务配置类
 */
class AIConfig {
  constructor() {
    // 从环境变量读取配置（可选）
    this.useOpenAI = process.env.OPENAI_API_KEY ? true : false;
    this.useAnthropic = process.env.ANTHROPIC_API_KEY ? true : false;
    this.openAIKey = process.env.OPENAI_API_KEY || '';
    this.anthropicKey = process.env.ANTHROPIC_API_KEY || '';
    this.openAIBaseUrl = process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1';
    this.anthropicBaseUrl = process.env.ANTHROPIC_BASE_URL || 'https://api.anthropic.com/v1';
    this.defaultModel = process.env.AI_DEFAULT_MODEL || 'gpt-3.5-turbo';
  }

  /**
   * 检查是否配置了任何LLM服务
   */
  hasAnyService() {
    return this.useOpenAI || this.useAnthropic;
  }

  /**
   * 检查是否配置了OpenAI服务
   */
  hasOpenAIService() {
    return this.useOpenAI && this.openAIKey;
  }

  /**
   * 检查是否配置了Anthropic服务
   */
  hasAnthropicService() {
    return this.useAnthropic && this.anthropicKey;
  }
}

/**
 * AI服务类
 */
class AIService {
  constructor(config = null) {
    this.config = config || new AIConfig();
  }

  /**
   * 分析重复上报问题
   * @param {Object} finding - Finding对象
   * @returns {Promise<Object>} 分析结果
   */
  async analyzeDuplicateIssue(finding) {
    if (!this.config.hasAnyService()) {
      return this.getFallbackAnalysis('duplicate', finding);
    }

    if (this.config.hasAnthropicService()) {
      return this.analyzeWithAnthropic('duplicate', finding);
    }

    if (this.config.hasOpenAIService()) {
      return this.analyzeWithOpenAI('duplicate', finding);
    }

    return this.getFallbackAnalysis('duplicate', finding);
  }

  /**
   * 分析逻辑矛盾问题
   * @param {Object} finding - Finding对象
   * @returns {Promise<Object>} 分析结果
   */
  async analyzeLogicConflict(finding) {
    if (!this.config.hasAnyService()) {
      return this.getFallbackAnalysis('logic_conflict', finding);
    }

    if (this.config.hasAnthropicService()) {
      return this.analyzeWithAnthropic('logic_conflict', finding);
    }

    if (this.config.hasOpenAIService()) {
      return this.analyzeWithOpenAI('logic_conflict', finding);
    }

    return this.getFallbackAnalysis('logic_conflict', finding);
  }

  /**
   * 分析频繁修改问题
   * @param {Object} finding - Finding对象
   * @returns {Promise<Object>} 分析结果
   */
  async analyzeFrequentRevisions(finding) {
    if (!this.config.hasAnyService()) {
      return this.getFallbackAnalysis('frequent_revisions', finding);
    }

    if (this.config.hasAnthropicService()) {
      return this.analyzeWithAnthropic('frequent_revisions', finding);
    }

    if (this.config.hasOpenAIService()) {
      return this.analyzeWithOpenAI('frequent_revisions', finding);
    }

    return this.getFallbackAnalysis('frequent_revisions', finding);
  }

  /**
   * 使用Anthropic Claude API分析
   */
  async analyzeWithAnthropic(issueType, finding) {
    const prompt = this.buildPrompt(issueType, finding);

    try {
      const response = await this.requestAnthropic(prompt);

      return {
        success: true,
        service: 'anthropic',
        model: response.model || 'claude-3-opus-20240229',
        explanation: response.content || '无法生成分析结果',
        suggestions: this.extractSuggestions(response.content || ''),
        confidence: 0.85
      };
    } catch (error) {
      console.error('Anthropic API调用失败:', error.message);
      return this.getFallbackAnalysis(issueType, finding, error.message);
    }
  }

  /**
   * 使用OpenAI API分析
   */
  async analyzeWithOpenAI(issueType, finding) {
    const prompt = this.buildPrompt(issueType, finding);

    try {
      const response = await this.requestOpenAI(prompt);

      return {
        success: true,
        service: 'openai',
        model: response.model || 'gpt-3.5-turbo',
        explanation: response.choices?.[0]?.message?.content || '无法生成分析结果',
        suggestions: this.extractSuggestions(response.choices?.[0]?.message?.content || ''),
        confidence: 0.85
      };
    } catch (error) {
      console.error('OpenAI API调用失败:', error.message);
      return this.getFallbackAnalysis(issueType, finding, error.message);
    }
  }

  /**
   * 构建分析提示
   */
  buildPrompt(issueType, finding) {
    const typeMap = {
      duplicate: '重复上报',
      logic_conflict: '逻辑矛盾',
      frequent_revisions: '频繁修改'
    };

    const records = finding.details?.records || [];
    const problemText = records.map(r => {
      return `周期: ${r.period}, 科室: ${r.department}, 指标: ${r.metricName}, 数值: ${r.value}`;
    }).join('\n');

    const basePrompt = `你是一个医院报表分析专家。请分析以下${typeMap[issueType]}问题：

问题类型：${typeMap[issueType]}
问题描述：${finding.description}

具体数据：
${problemText}

请提供：
1. 可能的原因分析（2-3条）
2. 降低此类问题发生频率的建议（3-5条）

请使用中文回答，以清晰、专业的语气。`;

    return basePrompt;
  }

  /**
   * 提取建议列表
   */
  extractSuggestions(text) {
    const suggestions = [];
    const lines = text.split('\n');

    for (const line of lines) {
      const trimmed = line.trim();
      // 匹配数字列表或项目符号
      const match = trimmed.match(/^[\d\-•*]\s+(.+)$/);
      if (match && match[1]) {
        suggestions.push(match[1]);
      }
    }

    // 如果没有提取到，返回整段文本
    if (suggestions.length === 0 && text.length > 50) {
      suggestions.push(text.substring(0, 500));
    }

    return suggestions.slice(0, 10); // 最多返回10条
  }

  /**
   * 降级分析结果
   */
  getFallbackAnalysis(issueType, finding, errorMessage = null) {
    const messages = {
      duplicate: '数据在多个周期保持不变，建议核查数据来源和录入流程是否存在问题',
      logic_conflict: '指标间逻辑关系不符合预期，建议核对计算公式和数据来源',
      frequent_revisions: '数据被多次修改，建议检查数据采集环节是否存在疑问'
    };

    return {
      success: false,
      service: 'fallback',
      explanation: messages[issueType] || '无可用分析',
      suggestions: [
        '检查数据录入流程',
        '核对原始数据来源',
        '确认计算公式正确性',
        '复查报表审核机制'
      ],
      confidence: 0.5,
      note: errorMessage ? `AI服务不可用: ${errorMessage}` : '未配置AI服务密钥'
    };
  }

  /**
   * HTTP请求工具
   */
  async requestAnthropic(prompt) {
    return new Promise((resolve, reject) => {
      const payload = {
        model: this.config.defaultModel,
        messages: [
          { role: 'user', content: prompt }
        ],
        max_tokens: 2048,
        temperature: 0.3
      };

      const req = http.request({
        hostname: 'api.anthropic.com',
        path: '/v1/messages',
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': this.config.anthropicKey,
          'anthropic-version': '2023-06-01',
          'anthropic-dangerous-direct-browser-access': 'true'
        }
      }, (res) => {
        let data = '';
        res.on('data', chunk => data += chunk);
        res.on('end', () => {
          try {
            const response = JSON.parse(data);
            if (response.error) {
              reject(new Error(response.error.message));
            } else {
              resolve(response);
            }
          } catch (e) {
            reject(new Error('解析响应失败: ' + e.message));
          }
        });
      });

      req.on('error', reject);
      req.write(JSON.stringify(payload));
      req.end();
    });
  }

  async requestOpenAI(prompt) {
    return new Promise((resolve, reject) => {
      const payload = {
        model: this.config.defaultModel,
        messages: [
          { role: 'system', content: '你是一个医院报表分析专家，擅长分析报表数据问题并提供改进建议。请用中文回答。' },
          { role: 'user', content: prompt }
        ],
        temperature: 0.3,
        max_tokens: 1000
      };

      const url = new URL(this.config.openAIBaseUrl + '/chat/completions');
      const options = {
        hostname: url.hostname,
        path: url.pathname,
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer ' + this.config.openAIKey
        }
      };

      const req = http.request(options, (res) => {
        let data = '';
        res.on('data', chunk => data += chunk);
        res.on('end', () => {
          try {
            const response = JSON.parse(data);
            if (response.error) {
              reject(new Error(response.error.message));
            } else {
              resolve(response);
            }
          } catch (e) {
            reject(new Error('解析响应失败: ' + e.message));
          }
        });
      });

      req.on('error', reject);
      req.write(JSON.stringify(payload));
      req.end();
    });
  }

  /**
   * 批量分析多个问题
   * @param {Array} findings - Finding对象数组
   * @returns {Promise<Array>} 分析结果数组
   */
  async analyzeBatch(findings) {
    const results = [];
    for (const finding of findings) {
      const result = await this.analyzeSingle(finding);
      results.push(result);
    }
    return results;
  }

  /**
   * 分析单个问题（自动判断类型）
   */
  async analyzeSingle(finding) {
    switch (finding.type) {
      case 'duplicate':
        return this.analyzeDuplicateIssue(finding);
      case 'logic_conflict':
        return this.analyzeLogicConflict(finding);
      case 'frequent_revisions':
        return this.analyzeFrequentRevisions(finding);
      default:
        return this.getFallbackAnalysis(finding.type, finding);
    }
  }
}

module.exports = {
  AIConfig,
  AIService
};
