const app = getApp();

Page({
  data: {
    role: null,
    tasks: [],
  },

  onLoad() {
    this.setData({ role: app.globalData.role });
    this.loadTasks();
  },

  onShow() {
    this.setData({ role: app.globalData.role });
    this.loadTasks();
  },

  loadTasks() {
    this.setData({
      tasks: [
        { id: 'T001', orderId: 'PD2026042701', status: 'pending', priority: 'high', desc: '拼豆图案定制 · 32×32 · 约4小时', deadline: '04-28', reward: 20 },
        { id: 'T002', orderId: 'PD2026042602', status: 'pending', priority: 'normal', desc: '拼豆图案A · 48×48 · 约6小时', deadline: '04-29', reward: 35 },
        { id: 'T003', orderId: 'PD2026042603', status: 'accepted', priority: 'normal', desc: '拼豆图案B · 32×32 · 约4小时', deadline: '04-28', reward: 20 },
      ],
    });
  },

  onAccept(e) {
    const { id } = e.currentTarget.dataset;
    wx.showModal({
      title: '确认接单',
      content: `确定接受任务 ${id}？`,
      success: res => {
        if (res.confirm) {
          wx.showToast({ title: '接单成功', icon: 'success' });
          this.loadTasks();
        }
      },
    });
  },
});
