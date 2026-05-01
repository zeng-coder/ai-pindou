Page({
  onLoad: function () {
    if (!wx.cloud) {
      console.error('请使用 2.2.3 或以上的基础库以使用云能力');
    } else {
      wx.cloud.init({ env: 'cloud1-d1gjep4vzdcd45ab9', traceUser: true });
    }
    wx.switchTab({ url: '/pages/home/index' });
  },
});
