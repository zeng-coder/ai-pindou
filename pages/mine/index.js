const app = getApp();

Page({
  data: {
    role: null,
    userInfo: null,
    isVip: false,
    collectCount: 0,
    orderStats: {
      pending: 0,
      shipped: 0,
      received: 0,
      completed: 0,
    },
    // 员工统计
    staffStats: {
      totalOrders: 0,
      pendingOrders: 0,
    },
  },

  onShow() {
    const { role, userInfo } = app.globalData;
    this.setData({ role, userInfo });

    if (app.isLoggedIn()) {
      this._loadUserStats();
    } else {
      this.setData({
        collectCount: 0,
        orderStats: { pending: 0, shipped: 0, received: 0, completed: 0 },
        staffStats: { totalOrders: 0, pendingOrders: 0 },
      });
    }
  },

  _loadUserStats() {
    wx.showLoading({ title: '加载中...' });
    const openid = app.globalData.openId;
    const role = app.globalData.role;

    const promises = [
      this._loadCollectCount(openid),
    ];

    // 根据角色加载不同统计
    if (role === 'customer') {
      promises.push(this._loadOrderStats(openid));
    } else if (role === 'owner' || role === 'staff') {
      promises.push(this._loadStaffStats());
    }

    Promise.all(promises).finally(() => {
      wx.hideLoading();
    });
  },

  _loadOrderStats(openid) {
    const db = wx.cloud.database();

    const statusMap = {
      pending: 'pending',
      shipped: 'shipped',
      received: 'received',
      completed: 'completed',
    };

    const promises = Object.entries(statusMap).map(([key, status]) => {
      return db.collection('orders')
        .where({
          _openid: openid,
          status: status,
        })
        .count()
        .then(res => ({ [key]: res.total }))
        .catch(() => ({ [key]: 0 }));
    });

    return Promise.all(promises).then(results => {
      const orderStats = Object.assign({}, ...results);
      this.setData({ orderStats });
    });
  },

  _loadStaffStats() {
    const db = wx.cloud.database();
    const openid = app.globalData.openId;
    const role = this.data.role;

    // 老板/员工：统计自己的订单
    const query = role === 'owner'
      ? { ownerOpenId: openid }
      : { staffOpenId: openid };

    return db.collection('orders')
      .where(query)
      .count()
      .then(res => {
        this.setData({ 'staffStats.totalOrders': res.total });
      })
      .catch(() => {});
  },

  _loadCollectCount(openid) {
    const db = wx.cloud.database();

    return db.collection('collects')
      .where({ _openid: openid })
      .count()
      .then(res => {
        this.setData({ collectCount: res.total });
      })
      .catch(() => {
        this.setData({ collectCount: 0 });
      });
  },

  onLogin() {
    wx.navigateTo({ url: '/pages/login/index' });
  },

  onProfile() {
    wx.navigateTo({ url: '/pages/settings/index' });
  },

  onSettings() {
    wx.navigateTo({ url: '/pages/settings/index' });
  },

  // ===== 顾客功能 =====

  onMyCollect() {
    if (!app.isLoggedIn()) {
      wx.navigateTo({ url: '/pages/login/index' });
      return;
    }
    wx.navigateTo({ url: '/pages/my-collect/index' });
  },

  onHistory() {
    wx.showToast({ title: '功能开发中', icon: 'none' });
  },

  onOrders() {
    if (!app.isLoggedIn()) {
      wx.navigateTo({ url: '/pages/login/index' });
      return;
    }
    wx.navigateTo({ url: '/pages/orders/index' });
  },

  onOrderTab(e) {
    if (!app.isLoggedIn()) {
      wx.navigateTo({ url: '/pages/login/index' });
      return;
    }
    const status = e.currentTarget.dataset.status;
    wx.navigateTo({ url: `/pages/orders/index?status=${status}` });
  },

  // ===== 员工/老板功能 =====

  onWorkbench() {
    if (!app.isLoggedIn()) {
      wx.navigateTo({ url: '/pages/login/index' });
      return;
    }
    // 跳转到工作台页面
    wx.navigateTo({ url: '/pages/staff/index' });
  },

  onStaffManage() {
    if (!app.isLoggedIn()) {
      wx.navigateTo({ url: '/pages/login/index' });
      return;
    }
    // 跳转到员工管理页面
    wx.navigateTo({ url: '/pages/staff/index?tab=manage' });
  },

  onStats() {
    if (!app.isLoggedIn()) {
      wx.navigateTo({ url: '/pages/login/index' });
      return;
    }
    wx.navigateTo({ url: '/pages/stats/index' });
  },

  onStoreManage() {
    if (!app.isLoggedIn()) {
      wx.navigateTo({ url: '/pages/login/index' });
      return;
    }
    wx.showToast({ title: '店铺管理开发中', icon: 'none' });
  },

  // ===== 通用功能 =====

  onContact() {
    wx.showModal({
      title: '联系客服',
      content: '客服电话：400-888-8888\n工作时间：9:00-21:00',
      showCancel: false,
      confirmText: '知道了',
    });
  },

  onLogout() {
    wx.showModal({
      title: '退出登录',
      content: '确定退出当前账号？',
      confirmText: '退出',
      confirmColor: '#E07A5F',
      success: (res) => {
        if (res.confirm) {
          app.clearUserContext();
          const { role, userInfo } = app.globalData;
          this.setData({
            role,
            userInfo,
            collectCount: 0,
            orderStats: { pending: 0, shipped: 0, received: 0, completed: 0 },
            staffStats: { totalOrders: 0, pendingOrders: 0 },
          });
          wx.showToast({ title: '已退出', icon: 'success' });
        }
      },
    });
  },
});
