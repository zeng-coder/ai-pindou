const app = getApp();

Page({
  data: {
    userRecord: null,
    stats: {
      todayOrders: 0,
      todayRevenue: 0,
      pendingTasks: 0,
    },
  },

  onLoad() {
    this.checkLogin();
  },

  onShow() {
    this.checkLogin();
  },

  checkLogin() {
    const userRecord = app.globalData.userRecord;
    if (!userRecord || !app.isLoggedIn()) {
      wx.redirectTo({ url: '/pages/login/index' });
      return;
    }

    // 仅 owner 可访问商家端
    if (userRecord.role !== 'owner') {
      wx.showModal({
        title: '无权限',
        content: '商家中心仅对老板账号开放',
        showCancel: false,
        success: () => wx.navigateBack(),
      });
      return;
    }

    this.setData({
      userRecord,
      userInfo: {
        nickName: userRecord.nickName,
        avatarUrl: userRecord.avatarUrl,
      },
    });

    this.fetchStats();
  },

  fetchStats() {
    // TODO: 从云开发数据库获取今日统计数据
    // wx.cloud.callFunction({
    //   name: 'ownerService',
    //   data: { action: 'getStats' },
    //   success: res => {
    //     if (res.result.code === 0) {
    //       this.setData({ stats: res.result.data });
    //     }
    //   }
    // });
  },

  onLogout() {
    wx.showModal({
      title: '确认退出',
      content: '确定要退出当前账号吗？',
      success: (res) => {
        if (res.confirm) {
          app.clearUserContext();
          wx.redirectTo({ url: '/pages/login/index' });
        }
      },
    });
  },
});
