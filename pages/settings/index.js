/**
 * 设置页 - pages/settings/index.js
 *
 * 功能：
 * 1. 修改头像 + 昵称
 * 2. 隐私设置
 * 3. 其他：关于我们、清理缓存、检查更新
 * 4. 退出登录
 */

const app = getApp();

Page({
  data: {
    saving: false,
    avatarUploading: false,
    role: null,
    userInfo: null,
    form: {
      avatarUrl: '',
      nickName: '',
    },
    privacy: {
      showCollect: true,
      showWorks: true,
    },
    cacheSize: '2.5MB',
  },

  onLoad(options) {
    const userRecord = app.globalData.userRecord;
    const userInfo = app.globalData.userInfo;
    const role = app.globalData.role;

    this.setData({
      role,
      userInfo,
      'form.avatarUrl': userInfo?.avatarUrl || '',
      'form.nickName': userInfo?.nickName || '',
    });

    this._loadSettings();
  },

  onShow() {
    const userRecord = app.globalData.userRecord;
    const userInfo = app.globalData.userInfo;
    this.setData({
      userInfo,
      'form.avatarUrl': userInfo?.avatarUrl || '',
      'form.nickName': userInfo?.nickName || '',
    });
  },

  _loadSettings() {
    // 从本地存储加载已保存的设置
    const savedSettings = wx.getStorageSync('userSettings');
    if (savedSettings) {
      this.setData({
        privacy: savedSettings.privacy || this.data.privacy,
      });
    }
  },

  _saveSettings() {
    wx.setStorageSync('userSettings', {
      privacy: this.data.privacy,
    });
  },

  /**
   * 选择头像
   */
  onChooseAvatar() {
    wx.chooseMedia({
      count: 1,
      mediaType: ['image'],
      sourceType: ['album', 'camera'],
      success: (res) => {
        const tempFilePath = res.tempFiles[0].tempFilePath;
        this._uploadAvatar(tempFilePath);
      },
    });
  },

  _uploadAvatar(filePath) {
    this.setData({ avatarUploading: true });

    const cloudPath = `avatars/${Date.now()}_${Math.random().toString(36).slice(2, 8)}.jpg`;

    wx.cloud.uploadFile({
      cloudPath,
      filePath,
      success: (res) => {
        this.setData({
          'form.avatarUrl': res.fileID,
          avatarUploading: false,
        });
        wx.showToast({ title: '头像已更新', icon: 'success' });
        // 自动保存到用户信息
        this._saveProfile(res.fileID, this.data.form.nickName);
      },
      fail: () => {
        this.setData({ avatarUploading: false });
        wx.showToast({ title: '头像上传失败', icon: 'none' });
      },
    });
  },

  _saveProfile(avatarUrl, nickName) {
    const openid = app.globalData.openId;
    const db = wx.cloud.database();

    db.collection('users')
      .where({ _openid: openid })
      .update({
        data: {
          avatarUrl: avatarUrl,
          nickName: nickName,
          updateTime: db.serverDate(),
        },
      })
      .then(() => {
        // 更新全局数据
        app.globalData.userRecord = { ...app.globalData.userRecord, avatarUrl, nickName };
        app.globalData.userInfo = { ...app.globalData.userInfo, avatarUrl, nickName };
      })
      .catch(err => {
        console.error('保存用户信息失败', err);
      });
  },

  /**
   * 昵称输入
   */
  onNicknameInput(e) {
    this.setData({ 'form.nickName': e.detail.value });
  },

  /**
   * 保存昵称
   */
  onSaveNickname() {
    const { avatarUrl, nickName } = this.data.form;
    if (nickName.trim()) {
      this._saveProfile(avatarUrl, nickName.trim());
      wx.showToast({ title: '昵称已保存', icon: 'success' });
    }
  },

  /**
   * 隐私开关切换
   */
  onPrivacyChange(e) {
    const type = e.currentTarget.dataset.type;
    const checked = e.detail;
    this.setData({ [`privacy.${type}`]: checked });
    this._saveSettings();
    wx.showToast({
      title: checked ? '已开启' : '已关闭',
      icon: 'none',
      duration: 1000,
    });
  },

  /**
   * 关于我们
   */
  onAbout() {
    wx.showModal({
      title: '关于我们',
      content: '莫愁拼豆 v1.0.0\n\n一款专注于拼豆创作的智能小程序\n\n联系我们：\n客服电话：400-888-8888\n工作时间：9:00-21:00',
      showCancel: false,
      confirmText: '知道了',
    });
  },

  /**
   * 清理缓存
   */
  onClearCache() {
    wx.showModal({
      title: '清理缓存',
      content: '确定要清理本地缓存吗？',
      confirmText: '清理',
      confirmColor: '#E07A5F',
      success: (res) => {
        if (res.confirm) {
          wx.showLoading({ title: '清理中...' });
          setTimeout(() => {
            wx.clearStorageSync();
            this.setData({ cacheSize: '0KB' });
            wx.hideLoading();
            wx.showToast({ title: '清理成功', icon: 'success' });
          }, 1000);
        }
      },
    });
  },

  /**
   * 检查更新
   */
  onCheckUpdate() {
    wx.showLoading({ title: '检查中...' });
    setTimeout(() => {
      wx.hideLoading();
      wx.showModal({
        title: '检查更新',
        content: '当前已是最新版本',
        showCancel: false,
        confirmText: '知道了',
      });
    }, 1500);
  },

  /**
   * 退出登录
   */
  onLogout() {
    wx.showModal({
      title: '提示',
      content: '确定要退出登录吗？',
      confirmText: '退出',
      confirmColor: '#E07A5F',
      success: (res) => {
        if (!res.confirm) return;

        app.clearUserContext();
        wx.removeStorageSync('userRecord');
        wx.removeStorageSync('userSettings');

        wx.switchTab({ url: '/pages/home/index' });
      },
    });
  },
});
