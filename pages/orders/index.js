const app = getApp();

Page({
  data: {
    active: 0,
    orders: [],
    loading: false,
    statusMap: {
      '0': 'all',
      '1': 'pending',
      '2': 'processing',
      '3': 'completed',
    },
    statusTextMap: {
      pending: '待付款',
      processing: '制作中',
      completed: '已完成',
      cancelled: '已取消',
    },
  },

  onLoad(options) {
    if (options.status) {
      const statusIndex = Object.entries(this.data.statusMap).find(
        ([_, v]) => v === options.status
      )?.[0];
      if (statusIndex !== undefined) {
        this.setData({ active: parseInt(statusIndex) });
      }
    }
  },

  onShow() {
    if (app.isLoggedIn()) {
      this._loadOrders();
    }
  },

  onChange(e) {
    const index = e.detail.name;
    this.setData({ active: index });
    this._loadOrders();
  },

  _loadOrders() {
    this.setData({ loading: true });
    const openid = app.globalData.openId;
    const db = wx.cloud.database();
    const _ = db.command;

    let query = db.collection('orders').where({ _openid: openid });

    const currentFilter = this.data.statusMap[this.data.active];
    if (currentFilter !== 'all') {
      query = db.collection('orders').where({
        _openid: openid,
        status: currentFilter,
      });
    }

    query
      .orderBy('createTime', 'desc')
      .get()
      .then(res => {
        const orders = res.data.map(item => ({
          id: item._id,
          orderId: item.orderId || item._id,
          status: item.status,
          statusText: this.data.statusTextMap[item.status] || item.status,
          time: this._formatTime(item.createTime),
          price: item.totalAmount || '0.00',
          name: item.productName || '拼豆定制作品',
          cover: item.cover || '',
        }));
        this.setData({ orders, loading: false });
      })
      .catch(err => {
        console.error('加载订单失败', err);
        this.setData({ orders: [], loading: false });
      });
  },

  _formatTime(timestamp) {
    if (!timestamp) return '';
    const date = new Date(timestamp);
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    return `${month}-${day} ${hours}:${minutes}`;
  },

  onOrderTap(e) {
    const { id } = e.currentTarget.dataset;
    wx.navigateTo({ url: `/pages/order-detail/index?id=${id}` });
  },

  onPullDownRefresh() {
    if (app.isLoggedIn()) {
      this._loadOrders().finally(() => {
        wx.stopPullDownRefresh();
      });
    } else {
      wx.stopPullDownRefresh();
    }
  },
});
