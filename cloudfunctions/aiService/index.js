const cloud = require('wx-server-sdk');
const { BaseService } = require('../baseService/index');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();

/**
 * AI Service - AI 服务云函数
 * 
 * 功能：
 * 1. generatePattern - 根据图片或关键词生成拼豆图案
 */
class AIService extends BaseService {
  constructor(event, context) {
    super(event, context);
  }

  /**
   * 主入口
   */
  async main() {
    const { action } = this.event;

    try {
      switch (action) {
        case 'generatePattern':
          return await this.generatePattern();
        case 'getPatternHistory':
          return await this.getPatternHistory();
        case 'getPatternDetail':
          return await this.getPatternDetail();
        case 'getColorPalette':
          return await this.getColorPalette();
        default:
          return {
            code: 404,
            message: `未知操作: ${action}`,
          };
      }
    } catch (error) {
      return this._handleError(error);
    }
  }

  /**
   * generatePattern - 生成拼豆图案
   * 
   * 输入：
   * - 方式1: 用户上传参考图片
   * - 方式2: 用户输入关键词
   * 
   * 输出：
   * - 像素矩阵
   * - 所需色号清单
   * 
   * @returns {Promise<Object>}
   */
  async generatePattern() {
    try {
      const { 
        inputType,      // 'image' | 'keywords'
        imageUrl,       // 输入图片URL (inputType=image)
        keywords,       // 关键词 (inputType=keywords)
        size,           // 图案尺寸 { width: number, height: number }
        ownerId,        // 加盟商ID (用于计费和配置)
        ownerConfig,    // 加盟商配置 (色号库、尺寸限制等)
      } = this.event;

      // 验证输入
      if (!inputType) {
        return {
          code: 400,
          message: '缺少输入类型',
          type: 'VALIDATION_ERROR',
        };
      }

      if (inputType === 'image' && !imageUrl) {
        return {
          code: 400,
          message: '缺少图片URL',
          type: 'VALIDATION_ERROR',
        };
      }

      if (inputType === 'keywords' && !keywords) {
        return {
          code: 400,
          message: '缺少关键词',
          type: 'VALIDATION_ERROR',
        };
      }

      // 设置默认尺寸
      const defaultSize = size || { width: 32, height: 32 };
      
      // 获取加盟商配置
      const config = await this._getOwnerConfig(ownerId || this.ownerId);
      
      // 调用 AI 模型生成图案
      const result = await this._callAIModel({
        inputType,
        imageUrl,
        keywords,
        size: defaultSize,
        config,
      });

      // 保存生成记录
      await this._saveGenerationRecord({
        inputType,
        imageUrl,
        keywords,
        size: defaultSize,
        result,
        ownerId: ownerId || this.ownerId,
      });

      return {
        code: 0,
        message: '生成成功',
        data: result,
      };
    } catch (error) {
      console.error('generatePattern error:', error);
      return this._handleError(error);
    }
  }

  /**
   * 获取图案生成历史
   */
  async getPatternHistory() {
    return await this.query('pattern_generations', {}, {
      page: this.event.page || 1,
      pageSize: this.event.pageSize || 20,
      orderBy: 'createdAt',
      sort: 'desc',
    });
  }

  /**
   * 获取图案详情
   */
  async getPatternDetail() {
    const { _id } = this.event;
    
    if (!_id) {
      return {
        code: 400,
        message: '缺少记录ID',
        type: 'VALIDATION_ERROR',
      };
    }

    return await this.getOne('pattern_generations', { _id });
  }

  /**
   * 获取色号清单
   */
  async getColorPalette() {
    const { ownerId } = this.event;
    
    try {
      const query = ownerId 
        ? this.getTenantQuery({ ownerId }, true)
        : this.getTenantQuery({}, false);

      const result = await db.collection('color_palettes')
        .where(query)
        .get();

      return {
        code: 0,
        message: 'success',
        data: result.data,
      };
    } catch (error) {
      return this._handleError(error);
    }
  }

  /**
   * 获取加盟商配置
   * @param {string} ownerId
   */
  async _getOwnerConfig(ownerId) {
    if (!ownerId) {
      return this._getDefaultConfig();
    }

    try {
      const result = await db.collection('owner_configs')
        .where({ ownerId, deleted: db.command.neq(true) })
        .limit(1)
        .get();

      if (result.data.length > 0) {
        return result.data[0];
      }

      return this._getDefaultConfig();
    } catch (error) {
      console.error('获取加盟商配置失败:', error);
      return this._getDefaultConfig();
    }
  }

  /**
   * 获取默认配置
   */
  _getDefaultConfig() {
    return {
      maxWidth: 64,
      maxHeight: 64,
      defaultWidth: 32,
      defaultHeight: 32,
      colorPalette: [
        { id: 'white', name: '白色', hex: '#FFFFFF' },
        { id: 'black', name: '黑色', hex: '#000000' },
        { id: 'red', name: '红色', hex: '#FF0000' },
        { id: 'orange', name: '橙色', hex: '#FFA500' },
        { id: 'yellow', name: '黄色', hex: '#FFFF00' },
        { id: 'green', name: '绿色', hex: '#008000' },
        { id: 'blue', name: '蓝色', hex: '#0000FF' },
        { id: 'purple', name: '紫色', hex: '#800080' },
        { id: 'pink', name: '粉色', hex: '#FFC0CB' },
        { id: 'brown', name: '棕色', hex: '#A52A2A' },
      ],
    };
  }

  /**
   * 调用 AI 模型
   * @param {Object} params
   */
  async _callAIModel(params) {
    const { inputType, imageUrl, keywords, size, config } = params;

    // TODO: 调用实际的 AI 模型服务
    // 这里预留接口，实际实现时可对接腾讯云 Hunyuan、DeepSeek 等

    try {
      // 模拟 AI 生成结果
      const pixelMatrix = this._generateMockPixelMatrix(size.width, size.height);
      const colorList = this._extractColorList(pixelMatrix, config.colorPalette);

      return {
        patternId: `pattern_${Date.now()}`,
        pixelMatrix,
        colorList,
        size,
        metadata: {
          inputType,
          generatedAt: new Date().toISOString(),
          model: 'hunyuan-v1',
        },
      };
    } catch (error) {
      console.error('AI 模型调用失败:', error);
      throw {
        code: 500,
        message: 'AI 生成失败，请稍后重试',
        type: 'AI_ERROR',
      };
    }
  }

  /**
   * 生成模拟像素矩阵（实际实现时替换为 AI 模型输出）
   * @param {number} width
   * @param {number} height
   */
  _generateMockPixelMatrix(width, height) {
    const matrix = [];
    for (let y = 0; y < height; y++) {
      const row = [];
      for (let x = 0; x < width; x++) {
        // 模拟简单的渐变图案
        const colorIndex = Math.floor((x + y) % 10);
        row.push({
          x,
          y,
          colorId: ['white', 'black', 'red', 'orange', 'yellow', 
                    'green', 'blue', 'purple', 'pink', 'brown'][colorIndex],
        });
      }
      matrix.push(row);
    }
    return matrix;
  }

  /**
   * 提取色号清单
   * @param {Array} pixelMatrix
   * @param {Array} colorPalette
   */
  _extractColorList(pixelMatrix, colorPalette) {
    const usedColors = new Set();
    
    pixelMatrix.forEach(row => {
      row.forEach(pixel => {
        usedColors.add(pixel.colorId);
      });
    });

    return Array.from(usedColors).map(colorId => {
      const paletteColor = colorPalette.find(c => c.id === colorId);
      return paletteColor || { id: colorId, name: colorId, hex: '#CCCCCC' };
    });
  }

  /**
   * 保存生成记录
   * @param {Object} params
   */
  async _saveGenerationRecord(params) {
    try {
      await db.collection('pattern_generations').add({
        data: {
          ...params,
          ...this.getCreateMetadata(),
        },
      });
    } catch (error) {
      console.error('保存生成记录失败:', error);
    }
  }
}

exports.main = async (event, context) => {
  const service = new AIService(event, context);
  return await service.main();
};
