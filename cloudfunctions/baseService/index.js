const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();

/**
 * BaseService - 云函数基础服务类
 * 
 * 功能：
 * 1. 自动注入 owner_id (租户隔离)
 * 2. 自动注入 operator_role (权限校验)
 * 3. 提供统一的数据库操作接口
 * 4. 统一的错误处理和响应格式
 */
class BaseService {
  /**
   * @param {Object} event - 云函数入参
   * @param {Object} context - 云函数上下文
   */
  constructor(event, context) {
    this.event = event;
    this.context = context;
    this.userInfo = null;
    this.ownerId = null;
    this.operatorRole = null;
    this.tenantId = null;
    
    this._initContext();
  }

  /**
   * 初始化上下文信息
   * 从 wxContext 中提取用户信息和租户信息
   */
  _initContext() {
    const wxContext = cloud.getWXContext();
    
    this.openId = wxContext.OPENID || null;
    this.appId = wxContext.APPID || null;
    this.unionId = wxContext.UNIONID || null;
    
    if (this.event.userInfo) {
      this.userInfo = this.event.userInfo;
      this.ownerId = this.userInfo.ownerId || null;
      this.operatorRole = this.userInfo.role || null;
      this.tenantId = this.userInfo.tenantId || null;
    }
  }

  /**
   * 获取当前操作者信息
   */
  getOperator() {
    return {
      openId: this.openId,
      ownerId: this.ownerId,
      role: this.operatorRole,
      tenantId: this.tenantId,
      userInfo: this.userInfo,
    };
  }

  /**
   * 权限校验
   * @param {string|string[]} allowedRoles - 允许的角色列表
   * @returns {boolean}
   */
  checkPermission(allowedRoles) {
    if (!allowedRoles) return true;
    
    const roles = Array.isArray(allowedRoles) ? allowedRoles : [allowedRoles];
    
    if (!this.operatorRole) {
      return false;
    }
    
    return roles.includes(this.operatorRole);
  }

  /**
   * 权限校验失败处理
   * @param {string} message - 错误消息
   */
  throwPermissionDenied(message = '权限不足') {
    throw {
      code: 403,
      message: message,
      type: 'PERMISSION_DENIED',
    };
  }

  /**
   * 确保有权限操作
   * @param {string|string[]} allowedRoles - 允许的角色
   * @param {string} message - 错误消息
   */
  requirePermission(allowedRoles, message = '权限不足') {
    if (!this.checkPermission(allowedRoles)) {
      this.throwPermissionDenied(message);
    }
  }

  /**
   * 获取带租户隔离的查询条件
   * @param {Object} query - 原始查询条件
   * @param {boolean} includeOwnerId - 是否强制包含 ownerId
   * @returns {Object} - 合并后的查询条件
   */
  getTenantQuery(query = {}, includeOwnerId = true) {
    const tenantQuery = {
      ...query,
      deleted: db.command.neq(true),
    };

    if (includeOwnerId && this.ownerId) {
      tenantQuery.ownerId = this.ownerId;
    }

    return tenantQuery;
  }

  /**
   * 获取创建操作需要的元数据
   * @returns {Object} - 创建元数据
   */
  getCreateMetadata() {
    return {
      ownerId: this.ownerId,
      tenantId: this.tenantId,
      createdBy: this.openId,
      createdByRole: this.operatorRole,
      createdAt: db.serverDate(),
      updatedAt: db.serverDate(),
    };
  }

  /**
   * 获取更新操作需要的元数据
   * @returns {Object} - 更新元数据
   */
  getUpdateMetadata() {
    return {
      updatedBy: this.openId,
      updatedByRole: this.operatorRole,
      updatedAt: db.serverDate(),
    };
  }

  /**
   * 查询列表
   * @param {string} collection - 集合名
   * @param {Object} query - 查询条件
   * @param {Object} options - 查询选项 (page, pageSize, orderBy, sort)
   * @returns {Promise<Object>}
   */
  async query(collection, query = {}, options = {}) {
    try {
      this.requirePermission(null);

      const { page = 1, pageSize = 20, orderBy, sort = 'desc' } = options;
      const skip = (page - 1) * pageSize;

      const tenantQuery = this.getTenantQuery(query);

      let queryBuilder = db.collection(collection).where(tenantQuery);

      if (orderBy) {
        queryBuilder = queryBuilder.orderBy(orderBy, sort);
      }

      const result = await queryBuilder
        .skip(skip)
        .limit(pageSize)
        .get();

      const countResult = await db.collection(collection)
        .where(tenantQuery)
        .count();

      return {
        code: 0,
        message: 'success',
        data: {
          list: result.data,
          pagination: {
            page,
            pageSize,
            total: countResult.total,
            totalPages: Math.ceil(countResult.total / pageSize),
          },
        },
      };
    } catch (error) {
      return this._handleError(error);
    }
  }

  /**
   * 查询单条记录
   * @param {string} collection - 集合名
   * @param {Object} query - 查询条件
   * @returns {Promise<Object>}
   */
  async getOne(collection, query) {
    try {
      const tenantQuery = this.getTenantQuery(query);

      const result = await db.collection(collection)
        .where(tenantQuery)
        .limit(1)
        .get();

      if (result.data.length === 0) {
        throw {
          code: 404,
          message: '记录不存在',
          type: 'NOT_FOUND',
        };
      }

      return {
        code: 0,
        message: 'success',
        data: result.data[0],
      };
    } catch (error) {
      return this._handleError(error);
    }
  }

  /**
   * 创建记录
   * @param {string} collection - 集合名
   * @param {Object} data - 创建数据
   * @param {boolean} requirePermission - 是否需要权限校验
   * @returns {Promise<Object>}
   */
  async create(collection, data, requirePermission = true) {
    try {
      if (requirePermission) {
        this.requirePermission(['owner', 'staff'], '无创建权限');
      }

      const metadata = this.getCreateMetadata();
      const createData = {
        ...data,
        ...metadata,
      };

      const result = await db.collection(collection).add({
        data: createData,
      });

      return {
        code: 0,
        message: '创建成功',
        data: {
          _id: result._id,
        },
      };
    } catch (error) {
      return this._handleError(error);
    }
  }

  /**
   * 更新记录
   * @param {string} collection - 集合名
   * @param {string} id - 记录ID
   * @param {Object} data - 更新数据
   * @param {boolean} requirePermission - 是否需要权限校验
   * @returns {Promise<Object>}
   */
  async update(collection, id, data, requirePermission = true) {
    try {
      if (requirePermission) {
        this.requirePermission(['owner', 'staff'], '无更新权限');
      }

      const tenantQuery = this.getTenantQuery({ _id: id });

      const checkResult = await db.collection(collection)
        .where(tenantQuery)
        .limit(1)
        .get();

      if (checkResult.data.length === 0) {
        throw {
          code: 404,
          message: '记录不存在或无权限访问',
          type: 'NOT_FOUND',
        };
      }

      const metadata = this.getUpdateMetadata();
      const updateData = {
        ...data,
        ...metadata,
      };

      await db.collection(collection).doc(id).update({
        data: updateData,
      });

      return {
        code: 0,
        message: '更新成功',
        data: { _id: id },
      };
    } catch (error) {
      return this._handleError(error);
    }
  }

  /**
   * 删除记录（软删除）
   * @param {string} collection - 集合名
   * @param {string} id - 记录ID
   * @param {boolean} requirePermission - 是否需要权限校验
   * @returns {Promise<Object>}
   */
  async delete(collection, id, requirePermission = true) {
    try {
      if (requirePermission) {
        this.requirePermission(['owner'], '无删除权限');
      }

      const tenantQuery = this.getTenantQuery({ _id: id });

      const checkResult = await db.collection(collection)
        .where(tenantQuery)
        .limit(1)
        .get();

      if (checkResult.data.length === 0) {
        throw {
          code: 404,
          message: '记录不存在或无权限访问',
          type: 'NOT_FOUND',
        };
      }

      await db.collection(collection).doc(id).update({
        data: {
          deleted: true,
          deletedBy: this.openId,
          deletedAt: db.serverDate(),
          ...this.getUpdateMetadata(),
        },
      });

      return {
        code: 0,
        message: '删除成功',
        data: { _id: id },
      };
    } catch (error) {
      return this._handleError(error);
    }
  }

  /**
   * 批量操作
   * @param {string} collection - 集合名
   * @param {string} action - 操作类型 (create/update/delete)
   * @param {Array} items - 数据列表
   * @returns {Promise<Object>}
   */
  async batch(collection, action, items) {
    try {
      const results = {
        success: [],
        failed: [],
      };

      for (const item of items) {
        try {
          let result;
          switch (action) {
            case 'create':
              result = await this.create(collection, item);
              break;
            case 'update':
              result = await this.update(collection, item._id, item);
              break;
            case 'delete':
              result = await this.delete(collection, item._id);
              break;
            default:
              throw { code: 400, message: '未知操作类型' };
          }

          if (result.code === 0) {
            results.success.push(item._id || result.data._id);
          } else {
            results.failed.push({ ...item, error: result.message });
          }
        } catch (error) {
          results.failed.push({ ...item, error: error.message });
        }
      }

      return {
        code: 0,
        message: '批量操作完成',
        data: results,
      };
    } catch (error) {
      return this._handleError(error);
    }
  }

  /**
   * 错误处理
   * @param {Object} error - 错误对象
   * @returns {Object}
   */
  _handleError(error) {
    console.error('BaseService Error:', error);

    const errorMap = {
      PERMISSION_DENIED: { code: 403, status: 403 },
      NOT_FOUND: { code: 404, status: 404 },
      VALIDATION_ERROR: { code: 400, status: 400 },
      SERVER_ERROR: { code: 500, status: 500 },
    };

    const mapped = errorMap[error.type] || errorMap.SERVER_ERROR;

    return {
      code: error.code || mapped.code,
      message: error.message || '服务器错误',
      type: error.type || 'SERVER_ERROR',
    };
  }

  /**
   * 验证必填字段
   * @param {Object} data - 待验证数据
   * @param {string[]} fields - 必填字段列表
   */
  validateRequired(data, fields) {
    const missing = fields.filter(field => {
      const value = data[field];
      return value === undefined || value === null || value === '';
    });

    if (missing.length > 0) {
      throw {
        code: 400,
        message: `缺少必填字段: ${missing.join(', ')}`,
        type: 'VALIDATION_ERROR',
      };
    }
  }

  /**
   * 获取聚合查询实例（带租户隔离）
   * @param {string} collection - 集合名
   * @returns {Collection}
   */
  getAggregate(collection) {
    const tenantQuery = this.getTenantQuery();
    return db.collection(collection).aggregate().match(tenantQuery);
  }
}

/**
 * 角色权限配置
 */
const ROLE_PERMISSIONS = {
  owner: {
    canCreate: true,
    canUpdate: true,
    canDelete: true,
    canManageStaff: true,
    canViewStats: true,
    canManageSettings: true,
  },
  staff: {
    canCreate: true,
    canUpdate: true,
    canDelete: false,
    canManageStaff: false,
    canViewStats: false,
    canManageSettings: false,
  },
  customer: {
    canCreate: false,
    canUpdate: false,
    canDelete: false,
    canManageStaff: false,
    canViewStats: false,
    canManageSettings: false,
  },
};

/**
 * 获取角色权限
 * @param {string} role - 角色
 * @returns {Object}
 */
function getRolePermissions(role) {
  return ROLE_PERMISSIONS[role] || {};
}

module.exports = {
  BaseService,
  ROLE_PERMISSIONS,
  getRolePermissions,
};
