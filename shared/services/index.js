/**
 * 云函数调用服务
 */
class CloudService {
  constructor() {
    this._callFunction = wx.cloud.callFunction;
  }

  /**
   * 调用云函数
   * @param {string} name - 云函数名称
   * @param {Object} data - 参数
   * @param {Object} options - 配置选项
   */
  async call(name, data = {}, options = {}) {
    const { timeout = 30000 } = options;

    try {
      const res = await this._callFunction({
        name,
        data,
        config: {
          timeout,
        },
      });

      if (res.errMsg && res.errMsg.includes('ok')) {
        return res.result;
      }

      throw new Error(res.errMsg || '云函数调用失败');
    } catch (error) {
      console.error(`[CloudService] call ${name} failed:`, error);
      throw error;
    }
  }

  /**
   * 调用云函数（简化版）
   * @param {string} name
   * @param {Object} data
   */
  static async callFunction(name, data = {}) {
    try {
      const res = await wx.cloud.callFunction({
        name,
        data,
      });

      return res.result;
    } catch (error) {
      console.error(`[CloudService] ${name} error:`, error);
      throw error;
    }
  }
}

/**
 * 数据库服务
 */
class DatabaseService {
  constructor() {
    this._db = wx.cloud.database();
  }

  get db() {
    return this._db;
  }

  /**
   * 查询列表
   * @param {string} collection
   * @param {Object} query
   * @param {Object} options
   */
  async query(collection, query = {}, options = {}) {
    const { page = 1, pageSize = 20, orderBy, sort = 'desc' } = options;
    const skip = (page - 1) * pageSize;

    try {
      let queryBuilder = this._db.collection(collection).where(query);

      if (orderBy) {
        queryBuilder = queryBuilder.orderBy(orderBy, sort);
      }

      const result = await queryBuilder
        .skip(skip)
        .limit(pageSize)
        .get();

      return {
        code: 0,
        data: result.data,
        pagination: {
          page,
          pageSize,
          total: result.data.length,
        },
      };
    } catch (error) {
      console.error(`[DatabaseService] query ${collection} error:`, error);
      throw error;
    }
  }

  /**
   * 查询单条
   * @param {string} collection
   * @param {Object} query
   */
  async getOne(collection, query) {
    try {
      const result = await this._db.collection(collection)
        .where(query)
        .limit(1)
        .get();

      if (result.data.length === 0) {
        return null;
      }

      return result.data[0];
    } catch (error) {
      console.error(`[DatabaseService] getOne ${collection} error:`, error);
      throw error;
    }
  }

  /**
   * 创建记录
   * @param {string} collection
   * @param {Object} data
   */
  async create(collection, data) {
    try {
      const result = await this._db.collection(collection).add({
        data: {
          ...data,
          createdAt: this._db.serverDate(),
          updatedAt: this._db.serverDate(),
        },
      });

      return {
        code: 0,
        _id: result._id,
      };
    } catch (error) {
      console.error(`[DatabaseService] create ${collection} error:`, error);
      throw error;
    }
  }

  /**
   * 更新记录
   * @param {string} collection
   * @param {string} id
   * @param {Object} data
   */
  async update(collection, id, data) {
    try {
      await this._db.collection(collection).doc(id).update({
        data: {
          ...data,
          updatedAt: this._db.serverDate(),
        },
      });

      return {
        code: 0,
        _id: id,
      };
    } catch (error) {
      console.error(`[DatabaseService] update ${collection} error:`, error);
      throw error;
    }
  }

  /**
   * 删除记录（软删除）
   * @param {string} collection
   * @param {string} id
   */
  async delete(collection, id) {
    return await this.update(collection, id, {
      deleted: true,
      deletedAt: this._db.serverDate(),
    });
  }
}

const cloudService = new CloudService();
const databaseService = new DatabaseService();

module.exports = {
  CloudService,
  DatabaseService,
  cloudService,
  databaseService,
};
