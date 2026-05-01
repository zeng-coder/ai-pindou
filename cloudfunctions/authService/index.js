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

// ============================================================
// 微信手机号解密（使用 Node.js 内置 crypto）
// ============================================================
const crypto = require('crypto');

function pkcs7Decode(buffer) {
  const pad = buffer[buffer.length - 1];
  if (pad < 1 || pad > 32) return buffer;
  return buffer.slice(0, buffer.length - pad);
}

function decryptData(appId, sessionKey, encryptedData, iv) {
  const sessionKeyBuf = Buffer.from(sessionKey, 'base64');
  const encryptedDataBuf = Buffer.from(encryptedData, 'base64');
  const ivBuf = Buffer.from(iv, 'base64');

  const decipher = crypto.createDecipheriv('aes-128-cbc', sessionKeyBuf, ivBuf);
  decipher.setAutoPadding(false);

  let decoded = Buffer.concat([decipher.update(encryptedDataBuf), decipher.final()]);
  decoded = pkcs7Decode(decoded);

  const decrypted = JSON.parse(decoded.toString('utf8'));

  if (decrypted.watermark.appid !== appId) {
    throw new Error('Illegal Buffer: appid mismatch');
  }

  return decrypted;
}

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
  const { code, nickName, avatarUrl, userId, phoneNumber } = event;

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
          ...(phoneNumber && { phoneNumber }),
        },
      });
      userRecord = {
        ...userRecord,
        nickName: nickName || userRecord.nickName,
        avatarUrl: avatarUrl || userRecord.avatarUrl,
        ...(phoneNumber && { phoneNumber }),
      };
    } else {
      // 新用户：创建记录，默认 customer
      const addResult = await db.collection('users').add({
        data: {
          openid,
          unionid: unionid || null,
          nickName: nickName || '微信用户',
          avatarUrl: avatarUrl || '',
          phoneNumber: phoneNumber || null,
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
        phoneNumber: phoneNumber || null,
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
// bindPhone - 微信手机号解密并绑定（旧方式，用于兼容）
// ============================================================
async function bindPhone(event) {
  const { code, encryptedData, iv } = event;

  if (!code) {
    return { code: 400, message: '缺少微信授权 code' };
  }

  const wxContext = cloud.getWXContext();
  const appId = wxContext.APPID || '';
  const appSecret = process.env.WX_APPSECRET || '';

  if (!appSecret) {
    return { code: 400, message: '未配置 WX_APPSECRET，无法解析手机号' };
  }

  try {
    const res = await cloud.request({
      url: `https://api.weixin.qq.com/sns/jscode2session?appid=${appId}&secret=${appSecret}&js_code=${code}&grant_type=authorization_code`,
      method: 'GET',
    });

    if (res.status !== 200 || !res.data.session_key) {
      return { code: 400, message: '微信接口异常，请重试' };
    }

    const sessionKey = res.data.session_key;

    // 如果前端传了 encryptedData 和 iv，在服务端解密
    if (encryptedData && iv) {
      try {
        const decrypted = decryptData(appId, sessionKey, encryptedData, iv);
        return {
          code: 0,
          data: { phoneNumber: decrypted.phoneNumber },
        };
      } catch (decryptErr) {
        console.error('[authService] 解密手机号失败:', decryptErr);
        return { code: 400, message: '手机号解密失败，请重试' };
      }
    }

    return {
      code: 0,
      data: { sessionKey, _note: '需要 encryptedData + iv' },
    };
  } catch (error) {
    console.error('[authService] bindPhone 异常:', error);
    return { code: 500, message: '解析手机号失败' };
  }
}

// ============================================================
// phoneQuickLogin - 微信手机号快速登录（新方式）
// ============================================================
async function phoneQuickLogin(event) {
  const { code } = event;

  if (!code) {
    return { code: 400, message: '缺少微信授权 code', type: 'VALIDATION_ERROR' };
  }

  const wxContext = cloud.getWXContext();
  const appId = wxContext.APPID || '';
  const appSecret = process.env.WX_APPSECRET || '';

  if (!appSecret) {
    return { code: 400, message: '未配置 WX_APPSECRET，无法使用手机号登录', type: 'CONFIG_ERROR' };
  }

  try {
    // 第一步：获取 access_token（建议生产环境缓存，这里简化处理）
    const tokenRes = await cloud.request({
      url: `https://api.weixin.qq.com/cgi-bin/token?grant_type=client_credential&appid=${appId}&secret=${appSecret}`,
      method: 'GET',
    });

    if (tokenRes.status !== 200 || !tokenRes.data.access_token) {
      console.error('[authService] 获取 access_token 失败:', tokenRes.data);
      return { code: 500, message: '获取授权凭证失败', type: 'AUTH_ERROR' };
    }

    const accessToken = tokenRes.data.access_token;

    // 第二步：使用动态令牌换取手机号
    const phoneRes = await cloud.request({
      url: `https://api.weixin.qq.com/wxa/business/getuserphonenumber?access_token=${accessToken}`,
      method: 'POST',
      header: { 'Content-Type': 'application/json' },
      data: { code },
    });

    if (phoneRes.status !== 200) {
      console.error('[authService] 获取手机号失败:', phoneRes.data);
      return { code: 500, message: '获取手机号失败', type: 'AUTH_ERROR' };
    }

    const phoneData = phoneRes.data || {};

    // 检查错误码
    if (phoneData.errcode && phoneData.errcode !== 0) {
      const errMsg = phoneData.errmsg || '获取手机号失败';
      console.error('[authService] 微信返回错误:', phoneData);
      return { code: phoneData.errcode, message: errMsg, type: 'WECHAT_ERROR' };
    }

    // 解析手机号
    const phoneInfo = phoneData.phone_info;
    if (!phoneInfo || !phoneInfo.phoneNumber) {
      return { code: 400, message: '未获取到有效手机号', type: 'VALIDATION_ERROR' };
    }

    const phoneNumber = phoneInfo.phoneNumber;
    const countryCode = phoneInfo.countryCode || '86';

    // 第三步：通过手机号查询/创建用户
    let userRecord;
    try {
      const existing = await db.collection('users')
        .where({ phoneNumber })
        .limit(1)
        .get();

      if (existing.data && existing.data.length > 0) {
        // 已存在用户：更新登录时间
        userRecord = existing.data[0];
        await db.collection('users').doc(userRecord._id).update({
          data: {
            lastLoginAt: db.serverDate(),
          },
        });
      } else {
        // 新用户：创建记录，默认 customer
        const addResult = await db.collection('users').add({
          data: {
            openid: null, // 手机号登录用户暂无 openid
            phoneNumber: phoneNumber,
            nickName: `用户${phoneNumber.slice(-4)}`, // 默认昵称
            avatarUrl: '',
            role: 'customer',
            ownerId: null,
            ownerOpenId: null,
            status: 'active',
            createdAt: db.serverDate(),
            lastLoginAt: db.serverDate(),
          },
        });

        userRecord = {
          _id: addResult._id,
          openid: null,
          phoneNumber: phoneNumber,
          nickName: `用户${phoneNumber.slice(-4)}`,
          avatarUrl: '',
          role: 'customer',
          ownerId: null,
          ownerOpenId: null,
          status: 'active',
        };
      }
    } catch (dbError) {
      console.error('[authService] 数据库操作异常:', dbError);
      return { code: 500, message: '数据库操作失败', type: 'DB_ERROR' };
    }

    return {
      code: 0,
      message: '登录成功',
      data: {
        userId: userRecord._id,
        openid: userRecord.openid,
        phoneNumber: userRecord.phoneNumber,
        nickName: userRecord.nickName,
        avatarUrl: userRecord.avatarUrl,
        role: userRecord.role,
        ownerId: userRecord.ownerId,
        ownerOpenId: userRecord.ownerOpenId || null,
        status: userRecord.status,
      },
    };
  } catch (error) {
    console.error('[authService] phoneQuickLogin 异常:', error);
    return { code: 500, message: '登录失败', type: 'SERVER_ERROR' };
  }
}

// ============================================================
// updateProfile - 更新用户头像和昵称
// ============================================================
async function updateProfile(event) {
  const { avatarUrl, nickName } = event;
  const wxContext = cloud.getWXContext();
  const openid = wxContext.OPENID;

  if (!openid) {
    return { code: 401, message: '无法获取用户身份，请重新登录', type: 'AUTH_ERROR' };
  }

  if (!nickName && !avatarUrl) {
    return { code: 400, message: '至少需要提供昵称或头像之一', type: 'VALIDATION_ERROR' };
  }

  try {
    const result = await db.collection('users')
      .where({ openid })
      .limit(1)
      .get();

    if (!result.data || result.data.length === 0) {
      return { code: 404, message: '用户不存在', type: 'NOT_FOUND' };
    }

    const userId = result.data[0]._id;
    const updateData = { updatedAt: db.serverDate() };
    if (nickName) updateData.nickName = nickName;
    if (avatarUrl) updateData.avatarUrl = avatarUrl;

    await db.collection('users').doc(userId).update({ data: updateData });

    return {
      code: 0,
      message: '更新成功',
      data: { nickName, avatarUrl },
    };
  } catch (error) {
    console.error('[authService] updateProfile 异常:', error);
    return { code: 500, message: '更新失败', type: 'DB_ERROR' };
  }
}

// ============================================================
// getDashboardStats - Web 管理后台获取统计数据
// ============================================================
async function getDashboardStats(event) {
  try {
    // 统计用户总数
    const usersResult = await db.collection('users').count();

    // 统计商家数量
    const ownersResult = await db.collection('users')
      .where({ role: 'owner' })
      .count();

    // 统计员工数量
    const staffResult = await db.collection('users')
      .where({ role: 'staff' })
      .count();

    // 统计订单总数
    const ordersResult = await db.collection('orders').count();

    return {
      code: 0,
      message: 'success',
      data: {
        totalUsers: usersResult.total,
        totalOwners: ownersResult.total,
        totalStaff: staffResult.total,
        totalOrders: ordersResult.total,
      },
    };
  } catch (error) {
    console.error('[authService] getDashboardStats 异常:', error);
    return { code: 500, message: '获取统计数据失败', type: 'DB_ERROR' };
  }
}

// ============================================================
// getAllUsers - Web 管理后台获取用户列表
// ============================================================
async function getAllUsers(event) {
  try {
    const result = await db.collection('users')
      .orderBy('createdAt', 'desc')
      .limit(100)
      .get();

    return {
      code: 0,
      message: 'success',
      data: result.data || [],
    };
  } catch (error) {
    console.error('[authService] getAllUsers 异常:', error);
    return { code: 500, message: '获取用户列表失败', type: 'DB_ERROR' };
  }
}

// ============================================================
// updateUserRoleById - Web 管理后台修改用户角色（按记录 ID）
// ============================================================
async function updateUserRoleById(event) {
  const { userId, newRole } = event;

  if (!userId || !newRole) {
    return { code: 400, message: '缺少 userId 或 newRole', type: 'VALIDATION_ERROR' };
  }

  if (!VALID_ROLES.includes(newRole)) {
    return { code: 400, message: `无效的角色值，可选: ${VALID_ROLES.join(' | ')}`, type: 'VALIDATION_ERROR' };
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
    console.error('[authService] updateUserRoleById 异常:', error);
    return { code: 500, message: '更新失败', type: 'DB_ERROR' };
  }
}

// ============================================================
// webLogin - Web 端账号密码登录（用于管理后台）
// ============================================================
const WEB_ADMIN_USERS = {
  mochou: '200052800',  // 默认管理员
};

// Web 端登录（简单 token 机制）
async function webLogin(event) {
  const { account, password } = event;

  if (!account || !password) {
    return { code: 400, message: '请输入账号和密码', type: 'VALIDATION_ERROR' };
  }

  // 验证账号密码
  if (!WEB_ADMIN_USERS[account] || WEB_ADMIN_USERS[account] !== password) {
    return { code: 401, message: '账号或密码错误', type: 'AUTH_ERROR' };
  }

  // 生成简单 token
  const token = Buffer.from(`${account}:${Date.now()}`).toString('base64');
  const wxContext = cloud.getWXContext();
  const envId = wxContext.APPID || 'unknown';

  // 可选：存储 token 到数据库（这里简化处理）
  return {
    code: 0,
    message: '登录成功',
    data: {
      token,
      account,
      name: '莫愁管理员',
      role: 'admin',
      envId,
    },
  };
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
      case 'bindPhone':
        return await bindPhone(event);
      case 'phoneQuickLogin':
        return await phoneQuickLogin(event);
      case 'updateProfile':
        return await updateProfile(event);
      case 'webLogin':
        return await webLogin(event);
      case 'getDashboardStats':
        return await getDashboardStats(event);
      case 'getAllUsers':
        return await getAllUsers(event);
      case 'updateUserRoleById':
        return await updateUserRoleById(event);
      default:
        return { code: 404, message: `未知操作: ${action}` };
    }
  } catch (error) {
    console.error('[authService] 未捕获异常:', error);
    return { code: 500, message: error.message || '服务器内部错误', type: 'SERVER_ERROR' };
  }
};
