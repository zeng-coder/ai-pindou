/**
 * API 接口定义文档
 * 
 * 项目：拼豆加盟 SaaS 系统
 * 版本：v1.0.0
 */

/**
 * ============================================
 * AI 服务接口 (aiService)
 * ============================================
 */

/**
 * generatePattern - 生成拼豆图案
 * 
 * [请求参数]
 * @param {string} action - 'generatePattern'
 * @param {string} inputType - 输入类型：'image' | 'keywords'
 * @param {string} [imageUrl] - 输入图片URL (inputType=image时必填)
 * @param {string} [keywords] - 关键词 (inputType=keywords时必填)
 * @param {Object} [size] - 图案尺寸
 * @param {number} [size.width=32] - 宽度 (1-64)
 * @param {number} [size.height=32] - 高度 (1-64)
 * @param {string} [ownerId] - 加盟商ID
 * 
 * [返回结果]
 * {
 *   code: 0,
 *   message: 'success',
 *   data: {
 *     patternId: 'pattern_1234567890',
 *     pixelMatrix: [           // 像素矩阵 [height][width]
 *       [{x: 0, y: 0, colorId: 'white'}, {x: 1, y: 0, colorId: 'red'}, ...],
 *       [{x: 0, y: 1, colorId: 'blue'}, {x: 1, y: 1, colorId: 'green'}, ...],
 *       ...
 *     ],
 *     colorList: [            // 色号清单
 *       { id: 'white', name: '白色', hex: '#FFFFFF' },
 *       { id: 'red', name: '红色', hex: '#FF0000' },
 *       ...
 *     ],
 *     size: { width: 32, height: 32 },
 *     metadata: {
 *       inputType: 'image',
 *       generatedAt: '2024-01-01T00:00:00.000Z',
 *       model: 'hunyuan-v1'
 *     }
 *   }
 * }
 */

/**
 * ============================================
 * 云函数基类 (baseService)
 * ============================================
 * 
 * 所有业务云函数都应继承 BaseService，自动获得：
 * 1. 租户隔离 (ownerId)
 * 2. 权限校验 (operatorRole)
 * 3. CRUD 封装
 * 
 * [角色权限]
 * - owner: 全权限（创建、更新、删除、管理员工、查看报表）
 * - staff: 部分权限（创建、更新）
 * - customer: 无操作权限
 * 
 * [自动注入字段]
 * 所有创建的记录自动包含：
 * - ownerId: 租户ID
 * - createdBy: 创建人openId
 * - createdByRole: 创建人角色
 * - createdAt: 创建时间
 * - updatedAt: 更新时间
 */

/**
 * ============================================
 * 用户认证接口 (authService)
 * ============================================
 */

/**
 * login - 微信一键登录
 * 自动完成：code换openid → 查询/创建用户记录 → 返回用户信息
 *
 * [请求参数]
 * @param {string} action - 'login'
 * @param {string} code - 微信授权 code（通过 wx.login() 获取）
 * @param {string} [nickName] - 微信昵称
 * @param {string} [avatarUrl] - 微信头像
 *
 * [返回结果]
 * {
 *   code: 0,
 *   message: '登录成功',
 *   data: {
 *     userId: 'xxx',          // 用户记录 _id
 *     openid: 'o6zAJs9...',   // 微信 openid
 *     nickName: '微信用户',
 *     avatarUrl: 'https://...',
 *     role: 'customer',        // 默认 customer（顾客），owner/staff 由管理员在Web端设置
 *     ownerId: null,          // 尚未绑定加盟商
 *   }
 * }
 */

/**
 * getUserInfo - 获取用户信息
 *
 * [请求参数]
 * @param {string} action - 'getUserInfo'
 * @param {string} openid - 用户 openid
 *
 * [返回结果]
 * { code: 0, data: { userId, openid, unionid, nickName, avatarUrl, role, ownerId, status, createdAt } }
 */

/**
 * updateUserRole - 管理员修改用户角色
 * 仅 admin 或 owner 角色可调用
 *
 * [权限规则]
 * - admin  → 可设置 owner / staff / customer（最高权限）
 * - owner  → 可设置 staff / customer（不能设置 owner 或 admin）
 *
 * [请求参数]
 * @param {string} action - 'updateUserRole'
 * @param {string} userId   - 被修改用户的记录 _id
 * @param {string} newRole  - 新角色：customer | staff | owner | admin
 * @param {string} operatorRole - 当前操作者角色
 *
 * [返回结果]
 * { code: 0, message: '角色更新成功', data: { userId, newRole, prevRole } }
 */

/**
 * getMyStaffList - 老板获取自己名下的员工列表
 *
 * [请求参数]
 * @param {string} action - 'getMyStaffList'
 * @param {string} operatorRole  - 当前操作者角色（owner）
 * @param {string} operatorOpenId - 当前操作者 openid
 *
 * [返回结果]
 * { code: 0, data: { list: [...] } }
 */

/**
 * addStaff - 老板添加员工
 *
 * [请求参数]
 * @param {string} action - 'addStaff'
 * @param {string} phone  - 员工手机号
 * @param {string} operatorRole   - 当前操作者角色（owner）
 * @param {string} operatorOpenId - 当前操作者 openid
 *
 * [返回结果]
 * { code: 0, message: '添加成功' } 或 { code: 501, message: '...' }
 */

/**
 * removeStaff - 老板移除员工（降级为顾客）
 *
 * [请求参数]
 * @param {string} action - 'removeStaff'
 * @param {string} userId  - 员工用户的 _id
 * @param {string} operatorRole   - 当前操作者角色（owner）
 * @param {string} operatorOpenId - 当前操作者 openid
 *
 * [返回结果]
 * { code: 0, message: '已移除员工', data: { userId } }
 */

/**
 * ============================================
 * 数据库集合设计
 * ============================================
 */

/**
 * users - 用户表（统一身份表，跨小程序和Web端）
 * {
 *   _id: string,               // 记录ID
 *   openid: string,            // 微信 openid（必填，唯一索引）
 *   unionid: string | null,    // 微信 unionid
 *   nickName: string,           // 微信昵称
 *   avatarUrl: string,          // 微信头像URL
 *   phone: string | null,      // 手机号（用于老板添加员工时查找）
 *   role: string,              // 角色：customer | staff | owner | admin
 *   ownerId: string | null,   // 所属加盟商ID（admin 为 null）
 *   ownerOpenId: string | null, // 绑定老板的 openid（仅 staff 使用）
 *   status: string,            // 状态：active | frozen | deleted
 *   createdAt: Date,           // 创建时间
 *   lastLoginAt: Date,         // 最后登录时间
 * }
 *
 * [角色说明]
 * - customer 顾客（默认）  小程序微信登录即得
 * - staff    员工           老板在小程序添加（需先在Web端创建账号）
 * - owner    老板/加盟商    管理员在 Web 端设置
 * - admin    超级管理员      管理员在 Web 端设置（可管理所有加盟商）
 *
 * [角色权限等级]
 * admin(3) > owner(2) > staff(1) > customer(0)
 */

/**
 * owners - 加盟商/店铺表（admin 创建）
 * {
 *   _id: string,
 *   ownerOpenId: string,      // 老板的 openid
 *   ownerName: string,         // 店铺名称
 *   ownerPhone: string,        // 老板手机号
 *   address: string,           // 店铺地址
 *   status: string,           // active | frozen
 *   createdAt: Date,
 *   updatedAt: Date,
 * }
 */

/**
 * orders - 订单表
 * {
 *   _id: string,
 *   ownerId: string,           // 租户ID（必填，租户隔离）
 *   customerOpenId: string,    // 顾客openId
 *   status: string,           // 订单状态
 *   items: Array,             // 订单项
 *   totalAmount: number,      // 总金额（分）
 *   patternId: string,        // 关联图案ID
 *   createdAt: Date,
 *   updatedAt: Date,
 * }
 */

/**
 * pattern_generations - 图案生成记录表
 * {
 *   _id: string,
 *   ownerId: string,           // 租户ID
 *   inputType: string,        // 'image' | 'keywords'
 *   imageUrl: string,         // 输入图片
 *   keywords: string,         // 关键词
 *   size: Object,             // { width, height }
 *   pixelMatrix: Array,       // 像素矩阵
 *   colorList: Array,         // 色号清单
 *   createdBy: string,       // 创建人
 *   createdAt: Date,
 * }
 */

/**
 * staff - 员工表
 * {
 *   _id: string,
 *   ownerId: string,           // 所属租户
 *   name: string,             // 姓名
 *   phone: string,            // 手机号
 *   role: string,             // 'staff'
 *   status: string,           // 状态
 *   createdAt: Date,
 * }
 */

/**
 * owner_configs - 加盟商配置表
 * {
 *   _id: string,
 *   ownerId: string,          // 加盟商ID
 *   maxWidth: number,         // 最大宽度
 *   maxHeight: number,       // 最大高度
 *   colorPalette: Array,     // 色号库
 *   adConfig: Object,        // 广告配置
 * }
 */

/**
 * color_palettes - 色号库表
 * {
 *   _id: string,
 *   ownerId: string,          // 租户ID
 *   id: string,               // 颜色ID
 *   name: string,             // 颜色名称
 *   hex: string,              // HEX色值
 * }
 */
