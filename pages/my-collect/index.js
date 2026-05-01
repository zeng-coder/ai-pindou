/**
 * 我的收藏 - pages/my-collect/index.js
 */

const app = getApp();

Page({
  data: {
    loading: true,
    list: [],
  },

  onLoad() {
    if (app.isLoggedIn()) {
      this._load();
    } else {
      this.setData({ loading: false, list: [] });
    }
  },

  onShow() {
    if (app.isLoggedIn()) {
      this._load();
    }
  },

  onPullDownRefresh() {
    if (app.isLoggedIn()) {
      this._load().finally(() => {
        wx.stopPullDownRefresh();
      });
    } else {
      wx.stopPullDownRefresh();
    }
  },

  _load() {
    this.setData({ loading: true });
    const openid = app.globalData.openId;
    const db = wx.cloud.database();

    return db.collection('collects')
      .where({ _openid: openid })
      .orderBy('createTime', 'desc')
      .get()
      .then(res => {
        const list = res.data.map(item => ({
          id: item.workId,
          workId: item.workId,
          title: item.workTitle || '作品',
          authorName: item.authorName || '未知作者',
          cover: item.workCover || '',
          coverLetter: (item.workTitle || '作').charAt(0),
        }));
        this.setData({ list, loading: false });
      })
      .catch(err => {
        console.error('加载收藏失败', err);
        this.setData({ list: [], loading: false });
      });
  },

  onTap(e) {
    const { id } = e.currentTarget.dataset;
    wx.navigateTo({ url: `/pages/work-detail/index?id=${id}` });
  },

  onUnlike(e) {
    const { id, idx } = e.currentTarget.dataset;
    const openid = app.globalData.openId;
    const db = wx.cloud.database();

    wx.showModal({
      title: '取消收藏',
      content: '确定要取消收藏该作品吗？',
      confirmText: '取消',
      confirmColor: '#E07A5F',
      success: (res) => {
        if (res.confirm) {
          db.collection('collects')
            .where({
              _openid: openid,
              workId: id,
            })
            .remove()
            .then(() => {
              const list = [...this.data.list];
              list.splice(idx, 1);
              this.setData({ list });
              wx.showToast({ title: '已取消收藏', icon: 'success' });
            })
            .catch(err => {
              console.error('取消收藏失败', err);
              wx.showToast({ title: '操作失败', icon: 'none' });
            });
        }
      },
    });
  },
});
