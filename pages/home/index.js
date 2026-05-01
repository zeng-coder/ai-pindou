const app = getApp();

Page({
  data: {
    role: null,
    userInfo: null,

    // Banner data
    banners: [
      {
        id: 1,
        title: 'AI智能生成',
        subtitle: '上传图片，一键转换为拼豆图案',
        btnText: '立即体验',
        icon: '🤖',
        bgStart: 'E07A5F',
        bgEnd: 'F2A68D',
      },
      {
        id: 2,
        title: '新学期特惠',
        subtitle: '全场8折起，拼豆好物等你选',
        btnText: '去看看',
        icon: '🎁',
        bgStart: '81B29A',
        bgEnd: 'A8D5BA',
      },
      {
        id: 3,
        title: '创意征集令',
        subtitle: '分享作品赢取精美礼品',
        btnText: '参与活动',
        icon: '✨',
        bgStart: '6C63FF',
        bgEnd: 'A5A1FF',
      },
    ],

    // Hot patterns data
    hotPatterns: [
      { id: 1, name: '可爱猫咪', letter: '🐱', desc: '32×32 · 12色', price: 88, bgStart: 'FFB5BA', bgEnd: 'FF8A95' },
      { id: 2, name: '像素动漫', letter: '🎭', desc: '48×48 · 16色', price: 128, bgStart: 'B5DEFF', bgEnd: '7DC4FF' },
      { id: 3, name: '风景插画', letter: '🌄', desc: '32×32 · 8色', price: 68, bgStart: 'FFE5B5', bgEnd: 'FFC870' },
      { id: 4, name: '文字定制', letter: '💬', desc: '自定义尺寸', price: 38, bgStart: 'D4B5FF', bgEnd: 'B57DFF' },
      { id: 5, name: '彩虹渐变', letter: '🌈', desc: '20×20 · 7色', price: 58, bgStart: 'B5FFD4', bgEnd: '7DFFB5' },
    ],

    // Trending list data
    trendingList: [
      { id: 1, title: '治愈系小熊', letter: '🧸', author: '小店拼豆', authorLetter: '小', likes: 328, isNew: true, bgStart: 'FFB5BA', bgEnd: 'FF8A95' },
      { id: 2, title: '马里奥兄弟', letter: '🍄', author: '豆豆手作', authorLetter: '豆', likes: 256, isNew: false, bgStart: 'FF6B6B', bgEnd: 'FF8E53' },
      { id: 3, title: '星空夜景', letter: '🌌', author: '手工达人', authorLetter: '手', likes: 412, isNew: true, bgStart: '6C63FF', bgEnd: 'A5A1FF' },
      { id: 4, title: '可爱柴犬', letter: '🐕', author: '拼拼凑凑', authorLetter: '拼', likes: 189, isNew: false, bgStart: 'FFE5B5', bgEnd: 'FFC870' },
      { id: 5, title: '呆萌龙猫', letter: '🐱', author: '小店拼豆', authorLetter: '小', likes: 567, isNew: false, bgStart: 'B5DEFF', bgEnd: '7DC4FF' },
      { id: 6, title: '玫瑰花束', letter: '🌹', author: '豆豆手作', authorLetter: '豆', likes: 234, isNew: true, bgStart: 'FFB5BA', bgEnd: 'FF8A95' },
    ],
  },

  onLoad() {
    const { role, userInfo } = app.globalData;
    this.setData({ role, userInfo });
  },

  onShow() {
    const { role, userInfo } = app.globalData;
    this.setData({ role, userInfo });
  },

  // ---- Navigation Handlers ----
  onSearch() {
    wx.showToast({ title: '搜索功能开发中', icon: 'none' });
  },

  onAI() {
    wx.navigateTo({ url: '/pages/ai/generate' });
  },

  onShop() {
    wx.switchTab({ url: '/pages/store/index' });
  },

  onWorks() {
    wx.switchTab({ url: '/pages/works/index' });
  },

  onOrders() {
    if (!app.isLoggedIn()) {
      wx.navigateTo({ url: '/pages/login/index' });
      return;
    }
    wx.navigateTo({ url: '/pages/order-detail/index?id=PD2026042701' });
  },

  onPattern(e) {
    const id = e.currentTarget.dataset.id;
    wx.navigateTo({ url: '/pages/ai/generate' });
  },

  onTrendingTap(e) {
    const id = e.currentTarget.dataset.id;
    const ids = ['P001', 'P002', 'P003', 'P004', 'P005', 'P006'];
    const goodsId = ids[id - 1] || 'P001';
    wx.navigateTo({ url: '/pages/goods-detail/index?id=' + goodsId });
  },

  onViewAll() {
    wx.switchTab({ url: '/pages/works/index' });
  },

  onSettings() {
    wx.navigateTo({ url: '/pages/settings/index' });
  },
});
