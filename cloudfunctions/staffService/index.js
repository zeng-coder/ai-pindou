/**
 * staffService - 员工管理云函数
 *
 * 功能：
 * 1. create  - 创建员工（关联 users 记录，owner 调用）
 * 2. list    - 员工列表（owner 可查看本店员工）
 * 3. detail  - 员工详情
 * 4. update  - 更新员工信息
 * 5. delete  - 删除员工（软删除，同时更新 users 记录）
 *
 * 注意：员工记录存于 staffs 集合；users 集合中的 role/ownerOpenId 同步更新
 */

const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();

class StaffService {
  constructor(event, context) {
    this.event = event;
    this.context = context;
    this._initContext();
  }

  _initContext() {
    const wxContext = cloud.getWXContext();
    this.openId = wxContext.OPENID || null;
    this.appId = wxContext.APPID || null;
    this.userInfo = this.event.userInfo || {};
    this.operatorRole = this.userInfo.role || null;
    this.ownerId = this.userInfo.ownerId || null;
  }

  async main() {
    const { action } = this.event;

    try {
      switch (action) {
        case 'create':
          return await this.createStaff();
        case 'list':
          return await this.getStaffList();
        case 'detail':
          return await this.getStaffDetail();
        case 'update':
          return await this.updateStaff();
        case 'delete':
          return await this.deleteStaff();
        default:
          return { code: 404, message: `未知操作: ${action}` };
      }
    } catch (error) {
      return this._handleError(error);
    }
  }

  /**
   * 创建员工
   * 流程：
   * 1. 在 staffs 集合创建员工记录
   * 2. 在 users 集合中查找对应 openid 的用户，更新 role=staff, ownerOpenId
   */
  async createStaff() {
    if (this.operatorRole !== 'owner') {
      return { code: 403, message: '仅老板可添加员工', type: 'PERMISSION_DENIED' };
    }

    const { name, phone, openid, remark } = this.event;
    if (!name || !phone) {
      return { code: 400, message: '姓名和手机号必填', type: 'VALIDATION_ERROR' };
    }

    try {
      // 在 staffs 集合创建记录
      const staffResult = await db.collection('staffs').add({
        data: {
          name,
          phone,
          openid: openid || null,
          role: 'staff',
          status: 'active',
          remark: remark || '',
          ownerId: this.ownerId,
          ownerOpenId: this.openId,
          createdBy: this.openId,
          createdAt: db.serverDate(),
          updatedAt: db.serverDate(),
          deleted: false,
        },
      });

      // 如果传入了 openid，同步更新 users 集合
      if (openid) {
        await db.collection('users')
          .where({ openid })
          .update({
            data: {
              role: 'staff',
              ownerOpenId: this.openId,
              ownerId: this.ownerId,
              updatedAt: db.serverDate(),
            },
          });
      }

      return {
        code: 0,
        message: '员工添加成功',
        data: { _id: staffResult._id, name, phone },
      };
    } catch (error) {
      console.error('[staffService] createStaff 异常:', error);
      return this._handleError(error);
    }
  }

  /**
   * 员工列表（按加盟商隔离）
   */
  async getStaffList() {
    if (this.operatorRole !== 'owner' && this.operatorRole !== 'staff') {
      return { code: 403, message: '无权限', type: 'PERMISSION_DENIED' };
    }

    const { page = 1, pageSize = 20 } = this.event;
    const skip = (page - 1) * pageSize;

    try {
      const where = {
        ownerOpenId: this.openId,
        deleted: db.command.neq(true),
      };

      const [listResult, countResult] = await Promise.all([
        db.collection('staffs')
          .where(where)
          .orderBy('createdAt', 'desc')
          .skip(skip)
          .limit(pageSize)
          .get(),
        db.collection('staffs')
          .where(where)
          .count(),
      ]);

      return {
        code: 0,
        message: 'success',
        data: {
          list: listResult.data,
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
   * 员工详情
   */
  async getStaffDetail() {
    const { _id } = this.event;
    if (!_id) {
      return { code: 400, message: '缺少 _id', type: 'VALIDATION_ERROR' };
    }

    try {
      const result = await db.collection('staffs')
        .where({ _id, ownerOpenId: this.openId, deleted: db.command.neq(true) })
        .limit(1)
        .get();

      if (!result.data || result.data.length === 0) {
        return { code: 404, message: '员工不存在', type: 'NOT_FOUND' };
      }

      return { code: 0, message: 'success', data: result.data[0] };
    } catch (error) {
      return this._handleError(error);
    }
  }

  /**
   * 更新员工信息
   */
  async updateStaff() {
    if (this.operatorRole !== 'owner') {
      return { code: 403, message: '仅老板可修改员工信息', type: 'PERMISSION_DENIED' };
    }

    const { _id, name, phone, status, remark } = this.event;
    if (!_id) {
      return { code: 400, message: '缺少 _id', type: 'VALIDATION_ERROR' };
    }

    try {
      const check = await db.collection('staffs')
        .where({ _id, ownerOpenId: this.openId })
        .limit(1)
        .get();

      if (!check.data || check.data.length === 0) {
        return { code: 404, message: '员工不存在', type: 'NOT_FOUND' };
      }

      const updateData = { updatedAt: db.serverDate() };
      if (name !== undefined) updateData.name = name;
      if (phone !== undefined) updateData.phone = phone;
      if (status !== undefined) updateData.status = status;
      if (remark !== undefined) updateData.remark = remark;

      await db.collection('staffs').doc(_id).update({ data: updateData });

      return { code: 0, message: '更新成功', data: { _id } };
    } catch (error) {
      return this._handleError(error);
    }
  }

  /**
   * 删除员工（软删除，同时将 users 记录降级为 customer）
   */
  async deleteStaff() {
    if (this.operatorRole !== 'owner') {
      return { code: 403, message: '仅老板可删除员工', type: 'PERMISSION_DENIED' };
    }

    const { _id } = this.event;
    if (!_id) {
      return { code: 400, message: '缺少 _id', type: 'VALIDATION_ERROR' };
    }

    try {
      const check = await db.collection('staffs')
        .where({ _id, ownerOpenId: this.openId })
        .limit(1)
        .get();

      if (!check.data || check.data.length === 0) {
        return { code: 404, message: '员工不存在', type: 'NOT_FOUND' };
      }

      const staff = check.data[0];

      // 软删除 staffs 记录
      await db.collection('staffs').doc(_id).update({
        data: {
          deleted: true,
          deletedAt: db.serverDate(),
          updatedAt: db.serverDate(),
        },
      });

      // 同步将 users 记录降级为 customer
      if (staff.openid) {
        await db.collection('users')
          .where({ openid: staff.openid })
          .update({
            data: {
              role: 'customer',
              ownerOpenId: null,
              updatedAt: db.serverDate(),
            },
          });
      }

      return { code: 0, message: '已删除', data: { _id } };
    } catch (error) {
      return this._handleError(error);
    }
  }

  _handleError(error) {
    console.error('[staffService] Error:', error);
    const typeMap = {
      PERMISSION_DENIED: 403,
      NOT_FOUND: 404,
      VALIDATION_ERROR: 400,
    };
    return {
      code: error.code || typeMap[error.type] || 500,
      message: error.message || '服务器错误',
      type: error.type || 'SERVER_ERROR',
    };
  }
}

exports.main = async (event, context) => {
  const service = new StaffService(event, context);
  return await service.main();
};
