Page({
  data: { imageUrl: '', keywords: '', inputType: 'image', loading: false },

  onImageUpload() {
    wx.chooseImage({
      count: 1, sizeType: ['compressed'], sourceType: ['album', 'camera'],
      success: res => this.setData({ imageUrl: res.tempFilePaths[0] }),
    });
  },

  onInputTypeChange(e) { this.setData({ inputType: e.detail }); },
  onKeywordsInput(e)  { this.setData({ keywords: e.detail }); },

  onGenerate() {
    const { imageUrl, keywords } = this.data;
    if (!imageUrl && !keywords) {
      wx.showToast({ title: '请上传图片或输入关键词', icon: 'none' });
      return;
    }
    this.setData({ loading: true });
    wx.showLoading({ title: '生成中…' });
    setTimeout(() => {
      wx.hideLoading();
      this.setData({ loading: false });
      wx.navigateTo({ url: '/pages/ai/result' });
    }, 2000);
  },
});
