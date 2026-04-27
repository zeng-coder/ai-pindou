const app = getApp();

Page({
  data: {
    active: 0,
    orders: [],
    allOrders: [
      { id: 'PD2026042701', status: 'pending', statusText: '待付款', time: '04-27 10:30', price: '168.00', name: '拼豆图案定制' },
      { id: 'PD2026042602', status: 'processing', statusText: '制作中', time: '04-26 14:20', price: '238.00', name: '拼豆图案A + 拼豆图案B' },
      { id: 'PD2026042503', status: 'completed', statusText: '已完成', time: '04-25 09:00', price: '99.00', name: '拼豆图案定制' },
    ],
  },

  onShow() {
    this.filterOrders(0);
  },

  onChange(e) {
    this.filterOrders(e.detail.name);
  },

  filterOrders(index) {
    const tabs = ['all', 'pending', 'processing', 'completed'];
    const filter = tabs[index];
    const filtered = filter === 'all'
      ? this.data.allOrders
      : this.data.allOrders.filter(o => o.status === filter);
    this.setData({ orders: filtered, active: index });
  },

  onOrderTap(e) {
    const { id } = e.currentTarget.dataset;
    wx.navigateTo({ url: `/pages/order-detail/index?id=${id}` });
  },
});
