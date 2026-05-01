const app = getApp();

Page({
  data: {
    loading: true,
    error: false,
    workId: '',
    work: {
      id: '',
      title: '',
      cover: '',
      avatar: '',
      author: '',
      time: '',
      desc: '',
      views: 0,
    },
    likeCount: 0,
    collectCount: 0,
    isLiked: false,
    isCollected: false,
    comments: [],
  },

  onLoad: function (options) {
    const id = options.id;
    if (!id) {
      this.setData({ loading: false, error: true });
      wx.showToast({ title: '参数错误', icon: 'none' });
      return;
    }
    this.setData({ workId: id });
    this._loadWork(id);
  },

  _loadWork(id) {
    this.setData({ loading: true, error: false });
    const db = wx.cloud.database();
    const _ = db.command;

    db.collection('works')
      .doc(id)
      .get()
      .then(res => {
        if (!res.data) {
          this.setData({ loading: false, error: true });
          return;
        }
        const d = res.data;
        const work = {
          id: d._id,
          title: d.title || '',
          cover: d.cover || '',
          avatar: d.avatarUrl || '',
          author: d.authorName || '未知作者',
          time: this._formatTime(d.createTime),
          desc: d.desc || '',
          views: d.views || 0,
        };
        this.setData({ work, loading: false });

        // 增加浏览量
        db.collection('works').doc(id).update({
          data: { views: _.inc(1) },
        });

        // 查询收藏数
        this._loadCollectCount(id);

        // 检查当前用户是否已收藏
        this._checkCollected(id);
      })
      .catch(err => {
        console.error('加载作品失败', err);
        this.setData({ loading: false, error: true });
      });
  },

  _loadCollectCount(workId) {
    wx.cloud
      .database()
      .collection('collects')
      .where({ workId: workId })
      .count()
      .then(res => {
        this.setData({ collectCount: res.total });
      })
      .catch(() => {});
  },

  _checkCollected(workId) {
    const openid = app.globalData.openId;
    if (!openid) return;
    wx.cloud
      .database()
      .collection('collects')
      .where({ workId: workId, _openid: openid })
      .count()
      .then(res => {
        this.setData({ isCollected: res.total > 0 });
      })
      .catch(() => {});
  },

  _formatTime(timestamp) {
    if (!timestamp) return '';
    const date = timestamp instanceof Date ? timestamp : new Date(timestamp);
    const now = new Date();
    const diff = now - date;
    if (diff < 60000) return '刚刚';
    if (diff < 3600000) return Math.floor(diff / 60000) + '分钟前';
    if (diff < 86400000) return Math.floor(diff / 3600000) + '小时前';
    if (diff < 604800000) return Math.floor(diff / 86400000) + '天前';
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  },

  onLike: function () {
    if (!app.isLoggedIn()) {
      wx.navigateTo({ url: '/pages/login/index' });
      return;
    }
    const { workId, isLiked, likeCount } = this.data;
    const newLiked = !isLiked;
    const newCount = newLiked ? likeCount + 1 : likeCount - 1;
    this.setData({ isLiked: newLiked, likeCount: newCount });

    wx.cloud
      .database()
      .collection('works')
      .doc(workId)
      .update({
        data: { likes: newLiked ? wx.cloud.database().command.inc(1) : wx.cloud.database().command.inc(-1) },
      })
      .then(() => wx.showToast({ title: newLiked ? '点赞成功' : '取消点赞', icon: 'success' }))
      .catch(err => {
        console.error('点赞失败', err);
        this.setData({ isLiked, likeCount });
      });
  },

  onCollect: function () {
    if (!app.isLoggedIn()) {
      wx.navigateTo({ url: '/pages/login/index' });
      return;
    }
    const { workId, isCollected, collectCount, work } = this.data;
    const db = wx.cloud.database();

    if (isCollected) {
      db.collection('collects')
        .where({ workId: workId, _openid: app.globalData.openId })
        .remove()
        .then(() => {
          this.setData({ isCollected: false, collectCount: collectCount - 1 });
          wx.showToast({ title: '已取消收藏', icon: 'success' });
        })
        .catch(err => {
          console.error('取消收藏失败', err);
        });
    } else {
      db.collection('collects')
        .add({
          data: {
            workId: workId,
            workTitle: work.title,
            workCover: work.cover,
            authorName: work.author,
            createTime: db.serverDate(),
          },
        })
        .then(() => {
          this.setData({ isCollected: true, collectCount: collectCount + 1 });
          wx.showToast({ title: '已收藏', icon: 'success' });
        })
        .catch(err => {
          console.error('收藏失败', err);
        });
    }
  },

  onComment: function () {
    this._showCommentInput();
  },

  onFocusComment: function () {
    this._showCommentInput();
  },

  _showCommentInput: function () {
    if (!app.isLoggedIn()) {
      wx.navigateTo({ url: '/pages/login/index' });
      return;
    }
    const that = this;
    wx.showModal({
      title: '发表评论',
      editable: true,
      placeholderText: '说点什么...',
      success: function (res) {
        if (res.content && res.confirm) {
          const newComment = {
            avatar: app.globalData.userInfo?.avatarUrl || '',
            author: app.globalData.userInfo?.nickName || '我',
            content: res.content,
            time: '刚刚',
          };
          const comments = [newComment, ...that.data.comments];
          that.setData({ comments });
          wx.showToast({ title: '评论成功', icon: 'success' });
        }
      },
    });
  },

  onOrder: function () {
    if (!app.isLoggedIn()) {
      wx.navigateTo({ url: '/pages/login/index' });
      return;
    }
    const that = this;
    wx.showModal({
      title: '立即定制',
      content: '确定定制「' + that.data.work.title + '」吗？',
      confirmText: '确认定制',
      confirmColor: '#E07A5F',
      success: function (res) {
        if (res.confirm) {
          wx.showToast({ title: '已加入定制清单', icon: 'success' });
        }
      },
    });
  },

  onBack: function () {
    wx.navigateBack();
  },

  onShare: function () {
    wx.showShareMenu({
      withShareTicket: true,
      menus: ['shareAppMessage', 'shareTimeline'],
    });
  },

  onShareAppMessage: function () {
    return {
      title: this.data.work.title,
      path: '/pages/work-detail/index?id=' + this.data.workId,
      imageUrl: this.data.work.cover,
    };
  },

  onShareTimeline: function () {
    return {
      title: this.data.work.title,
      query: 'id=' + this.data.workId,
      imageUrl: this.data.work.cover,
    };
  },
});
