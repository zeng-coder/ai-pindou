/**
 * 角色常量
 */
const ROLE = {
  OWNER: 'owner',       // 加盟商老板
  STAFF: 'staff',       // 员工
  CUSTOMER: 'customer',  // 顾客
};

/**
 * 订单状态常量
 */
const ORDER_STATUS = {
  PENDING: 'pending',           // 待支付
  PAID: 'paid',                 // 已支付
  PROCESSING: 'processing',     // 制作中
  COMPLETED: 'completed',       // 已完成
  CANCELLED: 'cancelled',       // 已取消
  REFUNDED: 'refunded',        // 已退款
};

/**
 * 任务状态常量
 */
const TASK_STATUS = {
  PENDING: 'pending',           // 待接单
  ACCEPTED: 'accepted',         // 已接单
  IN_PROGRESS: 'in_progress',   // 制作中
  COMPLETED: 'completed',       // 已完成
  CANCELLED: 'cancelled',       // 已取消
};

/**
 * AI 输入类型
 */
const AI_INPUT_TYPE = {
  IMAGE: 'image',               // 图片输入
  KEYWORDS: 'keywords',         // 关键词输入
};

/**
 * 性别常量
 */
const GENDER = {
  UNKNOWN: 0,
  MALE: 1,
  FEMALE: 2,
};

/**
 * 布尔值常量
 */
const BOOLEAN = {
  TRUE: true,
  FALSE: false,
};

/**
 * 分页默认值
 */
const PAGINATION = {
  DEFAULT_PAGE: 1,
  DEFAULT_PAGE_SIZE: 20,
  MAX_PAGE_SIZE: 100,
};

/**
 * 状态码
 */
const RESPONSE_CODE = {
  SUCCESS: 0,
  ERROR: -1,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  SERVER_ERROR: 500,
};

/**
 * 广告配置
 */
const AD_CONFIG = {
  // 激励视频广告单元ID（需要替换为实际的广告ID）
  REWARDED_VIDEO_AD_UNIT_ID: 'YOUR_REWARDED_VIDEO_AD_UNIT_ID',
  
  // 插屏广告单元ID
  INTERSTITIAL_AD_UNIT_ID: 'YOUR_INTERSTITIAL_AD_UNIT_ID',
  
  // Banner广告单元ID
  BANNER_AD_UNIT_ID: 'YOUR_BANNER_AD_UNIT_ID',
};

/**
 * 云环境ID
 */
const CLOUD_ENV = {
  // 主环境ID
  MAIN: 'YOUR_MAIN_ENV_ID',
  
  // 开发环境ID
  DEV: 'YOUR_DEV_ENV_ID',
};

module.exports = {
  ROLE,
  ORDER_STATUS,
  TASK_STATUS,
  AI_INPUT_TYPE,
  GENDER,
  BOOLEAN,
  PAGINATION,
  RESPONSE_CODE,
  AD_CONFIG,
  CLOUD_ENV,
};
