Page({
  data: { order: null },

  onLoad(options) {
    const id = options.id || 'PD2026042701';
    this.setData({
      order: {
        id,
        status: 'processing',
        statusText: '制作中',
        time: '2026-04-27 10:30',
        price: '168.00',
        items: [{ name: '拼豆图案定制', size: '32×32', qty: 1, price: '¥168.00' }],
        contact: '张三 138****1234',
        address: '北京市朝阳区某某街道',
      },
    });
  },

  onContact() { wx.makePhoneCall({ phoneNumber: '13812341234' }); },
});
