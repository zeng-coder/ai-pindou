const app = getApp();

Page({
  data: {
    role: null,
    userInfo: null,
  },

  onShow() {
    const { role, userInfo } = app.globalData;
    this.setData({ role, userInfo });
  },

  onLogin() { wx.navigateTo({ url: '/pages/login/index' }); },

  onLogout() {
    wx.showModal({
      title: '退出登录',
      content: '确定退出当前账号？',
      success: res => {
        if (res.confirm) {
          app.clearUserContext();
          const { role, userInfo } = app.globalData;
          this.setData({ role, userInfo });
          wx.showToast({ title: '已退出', icon: 'success' });
        }
      },
    });
  },

  onContact() {
    wx.showModal({ title: '联系客服', content: '客服电话：400-888-8888', showCancel: false });
  },
});
