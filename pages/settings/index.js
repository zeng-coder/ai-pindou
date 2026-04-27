Page({
  data: { shop: { name: '拼豆工作室', phone: '13812341234', address: '北京市朝阳区' } },

  onNameInput(e) { this.setData({ ['shop.name']: e.detail }); },
  onPhoneInput(e) { this.setData({ ['shop.phone']: e.detail }); },
  onAddressInput(e) { this.setData({ ['shop.address']: e.detail }); },

  onSave() { wx.showToast({ title: '保存成功', icon: 'success' }); },
});
