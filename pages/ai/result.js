Page({
  data: { pattern: { size: '32×32', colors: 12, time: '约4-6小时' } },
  onSave() { wx.showToast({ title: '已保存', icon: 'success' }); },
  onOrder() { wx.switchTab({ url: '/pages/orders/index' }); },
});
