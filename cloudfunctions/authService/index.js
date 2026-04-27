/**
 * authService - 认证服务云函数
 *
 * 功能：
 * 1. login          - 微信一键登录（自动创建/更新用户记录，默认 customer）
 * 2. getUserInfo    - 获取用户信息
 * 3. updateUserRole - 管理员修改用户角色
 *    - admin：可设置 owner / staff / customer
 *    - owner：可设置 staff / customer（不能设置 owner）
 *
 * 用户角色：
 * - customer  顾客（默认）  小程序登录即得
 * - staff     员工            老板在小程序添加
 * - owner     老板/加盟商      管理员在 Web 端设置
 * - admin     超级管理员       管理员在 Web 端设置
 *
 * 注意：
 * - 生产环境需要在云开发控制台为该函数配置 WX_APPSECRET 环境变量
 * - 调试模式：未配置 WX_APPSECRET 时，直接使用云函数上下文的 OPENID
 */

const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();

// 允许的角色列表
const VALID_ROLES = ['customer', 'staff', 'owner', 'admin'];

// 老板可分配的角色（不含 owner 和 admin）
const OWNER_ASSIGNABLE_ROLES = ['customer', 'staff'];

const ROLE_PERMISSIONS = {
  customer: 0,
  staff: 1,
  owner: 2,
  admin: 3,
};

/**
 * 获取微信用户身份
 * @param {Object} event
 * @returns {Promise<Object>} { openid, session_key, unionid, _debug }
 */
async function resolveWechatUser(event) {
  const wxContext = cloud.getWXContext();
  const appId = wxContext.APPID || '';
  const appSecret = process.env.WX_APPSECRET || '';

  // 调试模式：前端传入 guest_ userId
  if (event.userId && String(event.userId).startsWith('guest_')) {
    return {
      code: 0,
      data: {
        openid: event.userId,
        session_key: 'mock_session_key',
        unionid: null,
        _debug: true,
      },
    };
  }

  // 需要 code 换 openid
  if (!event.code) {
    return { code: 400, message: '缺少微信授权 code', type: 'VALIDATION_ERROR' };
  }

  // 有 WX_APPSECRET，走正式微信接口
  if (appSecret) {
    try {
      const res = await cloud.request({
        url: `https://api.weixin.qq.com/sns/jscode2session?appid=${appId}&secret=${appSecret}&js_code=${event.code}&grant_type=authorization_code`,
        method: 'GET',
      });

      if (res.status !== 200 || !res.data.openid) {
        const errMsg = res.data?.errmsg || '微信接口返回异常';
        return { code: 401, message: '微信授权失败: ' + errMsg, type: 'AUTH_ERROR' };
      }

      return {
        code: 0,
        data: {
          openid: res.data.openid,
          session_key: res.data.session_key,
          unionid: res.data.unionid || null,
        },
      };
    } catch (error) {
      console.error('[authService] 请求微信接口异常:', error);
      return { code: 500, message: '微信接口请求失败', type: 'NETWORK_ERROR' };
    }
  }

  // 无 WX_APPSECRET：尝试使用云函数上下文的 OPENID（调试模式）
  if (wxContext.OPENID) {
    return {
      code: 0,
      data: {
        openid: wxContext.OPENID,
        session_key: 'mock',
        unionid: wxContext.UNIONID || null,
        _debug: true,
      },
    };
  }

  return {
    code: 500,
    message: '未配置 WX_APPSECRET，且无法获取 OPENID，请联系管理员',
    type: 'SERVER_ERROR',
  };
}

/**
 * ============================================================
 * login - 微信一键登录
 * ============================================================
 * 自动完成：code换openid → 查询/创建用户记录 → 返回用户信息
 * 登录后默认角色为 customer（顾客）
 *
 * @param {string}   event.code       - 微信登录凭证（wx.login() 获取）
 * @param {string}   event.nickName    - 微信昵称（可选）
 * @param {string}   event.avatarUrl   - 微信头像URL（可选）
 * @param {string}   event.userId      - 调试模式标识（guest_ 开头）
 */
async function login(event) {
  const { code, nickName, avatarUrl, userId } = event;

  // 第一步：获取 openid
  const wxResult = await resolveWechatUser(event);
  if (wxResult.code !== 0) return wxResult;

  const { openid, unionid, _debug } = wxResult.data;

  // 第二步：查询/创建用户记录
  let userRecord;
  try {
    const existing = await db.collection('users')
      .where({ openid })
      .limit(1)
      .get();

    if (existing.data && existing.data.length > 0) {
      // 已存在：更新登录时间
      userRecord = existing.data[0];
      await db.collection('users').doc(userRecord._id).update({
        data: {
          nickName: nickName || userRecord.nickName,
          avatarUrl: avatarUrl || userRecord.avatarUrl,
          lastLoginAt: db.serverDate(),
        },
      });
      userRecord = {
        ...userRecord,
        nickName: nickName || userRecord.nickName,
        avatarUrl: avatarUrl || userRecord.avatarUrl,
      };
    } else {
      // 新用户：创建记录，默认 customer
      const addResult = await db.collection('users').add({
        data: {
          openid,
          unionid: unionid || null,
          nickName: nickName || '微信用户',
          avatarUrl: avatarUrl || '',
          role: 'customer',  // 默认顾客
          ownerId: null,    // 尚未绑定加盟商
          ownerOpenId: null, // 绑定老板的 openid（用于小程序端查询）
          status: 'active',
          createdAt: db.serverDate(),
          lastLoginAt: db.serverDate(),
        },
      });

      userRecord = {
        _id: addResult._id,
        openid,
        unionid,
        nickName: nickName || '微信用户',
        avatarUrl: avatarUrl || '',
        role: 'customer',
        ownerId: null,
        ownerOpenId: null,
        status: 'active',
      };
    }
  } catch (error) {
    console.error('[authService] 数据库操作异常:', error);
    return { code: 500, message: '数据库操作失败', type: 'DB_ERROR' };
  }

  return {
    code: 0,
    message: '登录成功',
    data: {
      userId: userRecord._id,
      openid: userRecord.openid,
      nickName: userRecord.nickName,
      avatarUrl: userRecord.avatarUrl,
      role: userRecord.role,
      ownerId: userRecord.ownerId,
      ownerOpenId: userRecord.ownerOpenId || null,
      status: userRecord.status,
      _debug: _debug || false,
    },
  };
}

/**
 * ============================================================
 * getUserInfo - 获取用户信息
 * ============================================================
 *
 * @param {string} event.openid - 用户 openid
 */
async function getUserInfo(event) {
  const { openid } = event;
  if (!openid) {
    return { code: 400, message: '缺少 openid', type: 'VALIDATION_ERROR' };
  }

  try {
    const result = await db.collection('users')
      .where({ openid })
      .limit(1)
      .get();

    if (!result.data || result.data.length === 0) {
      return { code: 404, message: '用户不存在', type: 'NOT_FOUND' };
    }

    const user = result.data[0];
    return {
      code: 0,
      message: 'success',
      data: {
        userId: user._id,
        openid: user.openid,
        unionid: user.unionid,
        nickName: user.nickName,
        avatarUrl: user.avatarUrl,
        role: user.role,
        ownerId: user.ownerId,
        ownerOpenId: user.ownerOpenId || null,
        status: user.status,
        createdAt: user.createdAt,
      },
    };
  } catch (error) {
    console.error('[authService] getUserInfo 异常:', error);
    return { code: 500, message: '查询失败', type: 'DB_ERROR' };
  }
}

/**
 * ============================================================
 * updateUserRole - 管理员修改用户角色
 * ============================================================
 *
 * 权限规则：
 * - admin  → 可设置 owner / staff / customer（最高权限）
 * - owner  → 可设置 staff / customer（不能升级为 owner 或 admin）
 *
 * @param {string} event.userId          - 被修改用户的记录 _id
 * @param {string} event.newRole          - 新角色：customer | staff | owner | admin
 * @param {string} event.operatorRole     - 当前操作者角色（admin | owner）
 */
async function updateUserRole(event) {
  const { userId, newRole, operatorRole } = event;

  if (!userId || !newRole) {
    return { code: 400, message: '缺少 userId 或 newRole', type: 'VALIDATION_ERROR' };
  }

  if (!VALID_ROLES.includes(newRole)) {
    return { code: 400, message: `无效的角色值，可选: ${VALID_ROLES.join(' | ')}`, type: 'VALIDATION_ERROR' };
  }

  // 权限分级
  const opLevel = ROLE_PERMISSIONS[operatorRole] ?? -1;
  if (opLevel < ROLE_PERMISSIONS.owner) {
    return { code: 403, message: '无权限修改用户角色', type: 'PERMISSION_DENIED' };
  }

  // owner 不能设置 owner 或 admin
  if (operatorRole === 'owner' && ROLE_PERMISSIONS[newRole] >= ROLE_PERMISSIONS.owner) {
    return { code: 403, message: '仅管理员可设置老板或管理员角色', type: 'PERMISSION_DENIED' };
  }

  // 目标角色等级不能高于操作者（防止 admin 被降级为 owner）
  if (ROLE_PERMISSIONS[newRole] > opLevel) {
    return { code: 403, message: '不能设置高于自身角色的等级', type: 'PERMISSION_DENIED' };
  }

  try {
    const result = await db.collection('users').doc(userId).get();
    if (!result.data) {
      return { code: 404, message: '用户不存在', type: 'NOT_FOUND' };
    }

    const user = result.data;

    // 更新角色
    await db.collection('users').doc(userId).update({
      data: {
        role: newRole,
        // staff/customer 解绑加盟商，owner/admin 保留 ownerId（由 admin 设置）
        ownerId: newRole === 'customer' ? null : (user.ownerId || null),
        updatedAt: db.serverDate(),
      },
    });

    return {
      code: 0,
      message: '角色更新成功',
      data: { userId, newRole, prevRole: user.role },
    };
  } catch (error) {
    console.error('[authService] updateUserRole 异常:', error);
    return { code: 500, message: '更新失败', type: 'DB_ERROR' };
  }
}

/**
 * ============================================================
 * getMyStaffList - 老板获取员工列表
 * ============================================================
 * 从 staffs 集合查询当前老板的所有员工（deleted=false）
 *
 * @param {string} event.operatorRole    - 当前操作者角色（owner）
 * @param {string} event.operatorOpenId  - 当前操作者 openid
 */
async function getMyStaffList(event) {
  const { operatorRole, operatorOpenId } = event;

  if (operatorRole !== 'owner') {
    return { code: 403, message: '仅老板可查看员工列表', type: 'PERMISSION_DENIED' };
  }

  if (!operatorOpenId) {
    return { code: 400, message: '缺少 operatorOpenId', type: 'VALIDATION_ERROR' };
  }

  try {
    const result = await db.collection('staffs')
      .where({
        ownerOpenId: operatorOpenId,
        deleted: db.command.neq(true),
      })
      .orderBy('createdAt', 'desc')
      .get();

    return {
      code: 0,
      message: 'success',
      data: result.data || [],
    };
  } catch (error) {
    console.error('[authService] getMyStaffList 异常:', error);
    return { code: 500, message: '查询失败', type: 'DB_ERROR' };
  }
}

/**
 * ============================================================
 * addStaff - 老板添加员工
 * ============================================================
 * 老板在小程序中通过手机号查找顾客，将其升级为员工
 *
 * @param {string} event.phone           - 员工手机号
 * @param {string} event.operatorRole    - 当前操作者角色（owner）
 * @param {string} event.operatorOpenId  - 当前操作者 openid
 * @param {string} event.operatorOwnerId - 当前操作者 ownerId
 */
async function addStaff(event) {
  const { phone, operatorRole, operatorOpenId, operatorOwnerId } = event;

  if (!phone) {
    return { code: 400, message: '缺少员工手机号', type: 'VALIDATION_ERROR' };
  }

  if (operatorRole !== 'owner') {
    return { code: 403, message: '仅老板可添加员工', type: 'PERMISSION_DENIED' };
  }

  if (!/^1[3-9]\d{9}$/.test(phone)) {
    return { code: 400, message: '手机号格式不正确', type: 'VALIDATION_ERROR' };
  }

  try {
    // 查找该手机号对应的顾客
    // 注意：users 集合需创建 phone 索引（唯一索引），否则精确查询会失败
    const result = await db.collection('users')
      .where({ phone, status: 'active' })
      .limit(1)
      .get();

    if (!result.data || result.data.length === 0) {
      return {
        code: 404,
        message: '未找到该手机号的顾客，请确认对方已使用手机号登录过小程序',
        type: 'NOT_FOUND',
      };
    }

    const user = result.data[0];

    // 不能重复添加（已是自己员工）
    if (user.ownerOpenId === operatorOpenId && user.role === 'staff') {
      return { code: 400, message: '该用户已经是你的员工', type: 'VALIDATION_ERROR' };
    }

    // 不能将自己添加为员工
    if (user.openid === operatorOpenId) {
      return { code: 400, message: '不能将自己添加为员工', type: 'VALIDATION_ERROR' };
    }

    // 升级 users 记录（role + ownerOpenId）
    await db.collection('users').doc(user._id).update({
      data: {
        role: 'staff',
        ownerOpenId: operatorOpenId,
        ownerId: operatorOwnerId || null,
        updatedAt: db.serverDate(),
      },
    });

    // 同步在 staffs 集合创建记录（取 users 的昵称作为默认员工名）
    await db.collection('staffs').add({
      data: {
        name: user.nickName || phone,
        phone: user.phone,
        openid: user.openid,
        role: 'staff',
        status: 'active',
        ownerOpenId: operatorOpenId,
        ownerId: operatorOwnerId || null,
        createdBy: operatorOpenId,
        createdAt: db.serverDate(),
        updatedAt: db.serverDate(),
        deleted: false,
      },
    });

    return {
      code: 0,
      message: '添加成功',
      data: { userId: user._id, openid: user.openid, nickName: user.nickName },
    };
  } catch (error) {
    console.error('[authService] addStaff 异常:', error);
    // 可能是 phone 索引不存在，提示管理员配置
    if (error.errCode === 503 || error.message?.includes('index')) {
      return {
        code: 503,
        message: '请在云开发控制台为 users 集合的 phone 字段创建索引后重试',
        type: 'INDEX_NOT_FOUND',
      };
    }
    return { code: 500, message: '操作失败', type: 'DB_ERROR' };
  }
}

/**
 * ============================================================
 * removeStaff - 老板移除员工（降级为顾客）
 * ============================================================
 *
 * @param {string} event.openid          - 员工微信 openid
 * @param {string} event.operatorRole    - 当前操作者角色
 * @param {string} event.operatorOpenId  - 当前操作者 openid
 */
async function removeStaff(event) {
  const { openid, operatorRole, operatorOpenId } = event;

  if (!openid) {
    return { code: 400, message: '缺少 openid', type: 'VALIDATION_ERROR' };
  }

  if (operatorRole !== 'owner') {
    return { code: 403, message: '仅老板可移除员工', type: 'PERMISSION_DENIED' };
  }

  try {
    const result = await db.collection('users')
      .where({ openid })
      .limit(1)
      .get();

    if (!result.data || result.data.length === 0) {
      return { code: 404, message: '用户不存在', type: 'NOT_FOUND' };
    }

    const user = result.data;

    // 校验：该员工是否属于当前老板
    if (user.ownerOpenId !== operatorOpenId) {
      return { code: 403, message: '无权操作该员工', type: 'PERMISSION_DENIED' };
    }

    if (user.role !== 'staff') {
      return { code: 400, message: '该用户不是员工', type: 'VALIDATION_ERROR' };
    }

    // 降级 users 记录
    await db.collection('users')
      .where({ openid })
      .update({
        data: {
          role: 'customer',
          ownerOpenId: null,
          ownerId: null,
          updatedAt: db.serverDate(),
        },
      });

    // 软删除 staffs 记录
    await db.collection('staffs')
      .where({ openid, ownerOpenId: operatorOpenId })
      .update({
        data: {
          deleted: true,
          deletedAt: db.serverDate(),
          updatedAt: db.serverDate(),
        },
      });

    return {
      code: 0,
      message: '已移除员工，恢复为顾客身份',
      data: { openid },
    };
  } catch (error) {
    console.error('[authService] removeStaff 异常:', error);
    return { code: 500, message: '操作失败', type: 'DB_ERROR' };
  }
}

// ============================================================
// 入口
// ============================================================
exports.main = async (event, context) => {
  const { action } = event;

  try {
    switch (action) {
      case 'login':
        return await login(event);
      case 'getUserInfo':
        return await getUserInfo(event);
      case 'updateUserRole':
        return await updateUserRole(event);
      case 'getMyStaffList':
        return await getMyStaffList(event);
      case 'addStaff':
        return await addStaff(event);
      case 'removeStaff':
        return await removeStaff(event);
      default:
        return { code: 404, message: `未知操作: ${action}` };
    }
  } catch (error) {
    console.error('[authService] 未捕获异常:', error);
    return { code: 500, message: error.message || '服务器内部错误', type: 'SERVER_ERROR' };
  }
};
