App({
  onLaunch: function () {
    this.initCloud();
    this.initGlobalData();
  },

  initCloud: function () {
    if (!wx.cloud) {
      console.error('[owner] 请使用微信基础库 2.2.3 或以上版本以使用云能力');
      return;
    }

    wx.cloud.init({
      env: wx.cloud.DYNAMIC_CURRENT_ENV,
      traceUser: true,
    });
  },

  initGlobalData: function () {
    this.globalData = {
      userInfo: null,
      openId: null,
      ownerId: null,
      role: null,
      userRecord: null,
    };
  },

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
    } catch (e) {}
  },

  clearUserContext: function () {
    this.globalData = { userInfo: null, openId: null, ownerId: null, role: null, userRecord: null };
    try { wx.removeStorageSync('userRecord'); } catch (e) {}
  },

  isLoggedIn: function () {
    return !!(this.globalData.openId && this.globalData.userRecord);
  },

  globalData: {},
});
