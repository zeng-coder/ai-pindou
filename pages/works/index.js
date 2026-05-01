const app = getApp();

Page({
  data: {
    currentTab: 'recommend',
    keyword: '',
    loading: false,
    noMore: false,
    page: 1,
    refreshing: false,

    // Publish
    publishSheet: false,
    pubForm: { title: '', desc: '', cover: '' },
    pubLoading: false,

    // Waterfall columns
    leftColumn: [],
    rightColumn: [],
  },

  onLoad() {
    this._loadPosts();
  },

  onPullDownRefresh() {
    this._loadPosts();
  },

  onReachBottom() {
    if (!this.data.noMore && !this.data.loading) {
      this._loadMore();
    }
  },

  _distributeToColumns(list) {
    let left = [];
    let right = [];
    list.forEach((item, idx) => {
      if (idx % 2 === 0) {
        left.push(item);
      } else {
        right.push(item);
      }
    });
    return { leftColumn: left, rightColumn: right };
  },

  _loadPosts() {
    this.setData({ loading: true, page: 1 });

    const db = wx.cloud.database();
    const _ = db.command;

    let query = db.collection('works').where({
      status: 'published',
    });

    if (this.data.currentTab === 'latest') {
      query = query.orderBy('createTime', 'desc');
    } else if (this.data.currentTab === 'recommend') {
      query = query.orderBy('likes', 'desc');
    }

    query
      .limit(20)
      .get()
      .then(res => {
        const columns = this._distributeToColumns(res.data);
        this.setData({
          ...columns,
          loading: false,
          noMore: res.data.length < 20,
          refreshing: false,
        });
        wx.stopPullDownRefresh();
      })
      .catch(err => {
        console.error('加载作品失败', err);
        this.setData({ loading: false, refreshing: false });
        wx.stopPullDownRefresh();
      });
  },

  _loadMore() {
    if (this.data.loading || this.data.noMore) return;

    this.setData({ loading: true, page: this.data.page + 1 });
    const db = wx.cloud.database();

    let query = db.collection('works')
      .where({ status: 'published' })
      .orderBy('createTime', 'desc')
      .skip((this.data.page - 1) * 20)
      .limit(20);

    query
      .get()
      .then(res => {
        const newList = [...this.data.leftColumn, ...this.data.rightColumn, ...res.data];
        const columns = this._distributeToColumns(newList);
        this.setData({
          ...columns,
          loading: false,
          noMore: res.data.length < 20,
        });
      })
      .catch(err => {
        console.error('加载更多失败', err);
        this.setData({ loading: false });
      });
  },

  onRefresh() {
    this.setData({ refreshing: true });
    this._loadPosts();
  },

  onSwitchTab(e) {
    const tab = e.currentTarget.dataset.tab;
    this.setData({
      currentTab: tab,
      page: 1,
      noMore: false,
      leftColumn: [],
      rightColumn: [],
    });
    this._loadPosts();
  },

  onSearchInput(e) {
    this.setData({ keyword: e.detail.value });
  },

  onSearchSubmit() {
    if (this.data.keyword.trim()) {
      wx.showToast({ title: '搜索：' + this.data.keyword, icon: 'none' });
    }
  },

  // 跳转到作品详情
  onItemTap(e) {
    const { id } = e.currentTarget.dataset;
    wx.navigateTo({ url: '/pages/work-detail/index?id=' + id });
  },

  // 发布作品
  onPublish() {
    if (!app.isLoggedIn()) {
      wx.navigateTo({ url: '/pages/login/index' });
      return;
    }
    this.setData({ publishSheet: true, pubForm: { title: '', desc: '', cover: '' } });
  },

  onClosePublish() {
    this.setData({ publishSheet: false });
  },

  onPubTitleInput(e) {
    this.setData({ 'pubForm.title': e.detail.value });
  },

  onPubDescInput(e) {
    this.setData({ 'pubForm.desc': e.detail.value });
  },

  onChooseCover() {
    wx.chooseMedia({
      count: 1,
      mediaType: ['image'],
      sourceType: ['album', 'camera'],
      success: (res) => {
        const filePath = res.tempFiles[0].tempFilePath;
        this.setData({ 'pubForm.cover': filePath });
      },
    });
  },

  onSubmitPublish() {
    if (this.data.pubLoading) return;

    const { title, desc, cover } = this.data.pubForm;

    if (!title.trim()) {
      wx.showToast({ title: '请输入标题', icon: 'none' });
      return;
    }

    this.setData({ pubLoading: true });
    wx.showLoading({ title: '发布中...' });

    const openid = app.globalData.openId;
    const userInfo = app.globalData.userInfo || {};

    const uploadAndSave = async () => {
      let coverUrl = '';

      // 上传封面图到云存储
      if (cover) {
        const cloudPath = `works/covers/${openid}_${Date.now()}.${cover.split('.').pop() || 'jpg'}`;
        try {
          const uploadRes = await wx.cloud.uploadFile({
            cloudPath,
            filePath: cover,
          });
          coverUrl = uploadRes.fileID;
        } catch (err) {
          console.error('封面上传失败', err);
        }
      }

      // 保存作品信息到数据库
      const db = wx.cloud.database();
      return db.collection('works').add({
        data: {
          title: title.trim(),
          desc: desc.trim(),
          cover: coverUrl,
          authorOpenid: openid,
          authorName: userInfo.nickName || '匿名用户',
          authorAvatar: userInfo.avatarUrl || '',
          likes: 0,
          views: 0,
          status: 'published',
          createTime: db.serverDate(),
        },
      });
    };

    uploadAndSave()
      .then(() => {
        this.setData({ pubLoading: false, publishSheet: false });
        wx.hideLoading();
        wx.showToast({ title: '发布成功', icon: 'success' });
        this._loadPosts();
      })
      .catch(err => {
        console.error('发布失败', err);
        this.setData({ pubLoading: false });
        wx.hideLoading();
        wx.showToast({ title: '发布失败，请重试', icon: 'none' });
      });
  },
});
