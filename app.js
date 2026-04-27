/**
 * 拼豆 SaaS - 微信小程序入口
 * app.js
 */

App({
  onLaunch: function () {
    this.initCloud();
    this.initGlobalData();
    this.restoreSession();
  },

  /**
   * 初始化云开发
   */
  initCloud: function () {
    if (!wx.cloud) {
      console.error('[app] 请使用微信基础库 2.2.3 或以上版本以使用云能力');
      return;
    }

    wx.cloud.init({
      env: wx.cloud.DYNAMIC_CURRENT_ENV,
      traceUser: true,
    });

    console.log('[app] 云开发初始化完成');
  },

  /**
   * 初始化全局数据
   */
  initGlobalData: function () {
    this.globalData = {
      userInfo: null,
      openId: null,
      ownerId: null,
      role: null,         // customer | staff | owner | admin
      userRecord: null,
    };
  },

  /**
   * 冷启动时从 storage 恢复登录状态
   */
  restoreSession: function () {
    try {
      const cached = wx.getStorageSync('userRecord');
      if (cached && cached.openid) {
        this.globalData.userRecord = cached;
        this.globalData.userInfo = {
          nickName: cached.nickName,
          avatarUrl: cached.avatarUrl,
        };
        this.globalData.openId = cached.openid;
        this.globalData.ownerId = cached.ownerId;
        this.globalData.role = cached.role;
      }
    } catch (e) {
      console.error('[app] 恢复会话失败', e);
    }
  },

  /**
   * 设置登录后的用户上下文
   * @param {Object} userRecord - authService 返回的完整用户信息
   */
  setUserContext: function (userRecord) {
    this.globalData.userRecord = userRecord;
    this.globalData.userInfo = {
      nickName: userRecord.nickName,
      avatarUrl: userRecord.avatarUrl,
    };
    this.globalData.openId = userRecord.openid;
    this.globalData.ownerId = userRecord.ownerId;
    this.globalData.role = userRecord.role;

    try {
      wx.setStorageSync('userRecord', userRecord);
    } catch (e) {
      console.error('[app] 写入 storage 失败', e);
    }
  },

  /**
   * 清除用户上下文（退出登录）
   */
  clearUserContext: function () {
    this.globalData.userInfo = null;
    this.globalData.openId = null;
    this.globalData.ownerId = null;
    this.globalData.role = null;
    this.globalData.userRecord = null;

    try {
      wx.removeStorageSync('userRecord');
    } catch (e) {
      console.error('[app] 清除 storage 失败', e);
    }
  },

  // ============================================================
  // 登录状态判断
  // ============================================================

  isLoggedIn: function () {
    return !!(this.globalData.openId && this.globalData.userRecord);
  },

  getRole: function () {
    return this.globalData.role;
  },

  // ============================================================
  // 角色判断（所有角色均继承自 customer）
  // ============================================================

  isCustomer: function () {
    return this.globalData.role === 'customer';
  },

  isStaff: function () {
    return this.globalData.role === 'staff';
  },

  isOwner: function () {
    return this.globalData.role === 'owner';
  },

  /** 超级管理员（Web 端） */
  isAdmin: function () {
    return this.globalData.role === 'admin';
  },

  /** 有店铺身份（owner 或 staff） */
  hasShopAccess: function () {
    const role = this.globalData.role;
    return role === 'owner' || role === 'staff';
  },

  /** 是否为老板（可管理员工） */
  isBoss: function () {
    return this.globalData.role === 'owner';
  },

  globalData: {},
});
