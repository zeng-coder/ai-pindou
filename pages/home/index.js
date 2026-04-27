const app = getApp();

Page({
  data: {
    role: null,
    userInfo: null,
    stats: {},
    hotPatterns: [
      { id: 1, name: '可爱猫咪', desc: '32×32 · 12色' },
      { id: 2, name: '像素动漫', desc: '48×48 · 16色' },
      { id: 3, name: '风景插画', desc: '32×32 · 8色' },
      { id: 4, name: '文字定制', desc: '自定义尺寸' },
    ],
  },

  onLoad() {
    const { role, userInfo } = app.globalData;
    this.setData({ role, userInfo });
    this.loadStats();
  },

  onShow() {
    const { role, userInfo } = app.globalData;
    this.setData({ role, userInfo });
    this.loadStats();
  },

  loadStats() {
    const role = app.globalData.role;
    let stats = {};
    if (role === 'owner') {
      stats = { pending: 3, processing: 5, todayRevenue: 2380, staff: 2 };
    } else if (role === 'staff') {
      stats = { pending: 8, inProgress: 2, doneToday: 4 };
    }
    this.setData({ stats });
  },

  onGenerate() {
    wx.navigateTo({ url: '/pages/ai/generate' });
  },

  onOrders() { wx.switchTab({ url: '/pages/orders/index' }); },
  onTasks()  { wx.switchTab({ url: '/pages/tasks/index' }); },
  onStats()  { wx.navigateTo({ url: '/pages/stats/index' }); },
  onStaff()  { wx.navigateTo({ url: '/pages/staff/index' }); },
  onSettings() { wx.navigateTo({ url: '/pages/settings/index' }); },
  onLogin()  { wx.navigateTo({ url: '/pages/login/index' }); },
  onPattern(e) { wx.navigateTo({ url: '/pages/ai/generate' }); },
});
