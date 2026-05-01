/**
 * 登录页 - pages/login/index.js
 *
 * 支持两种登录方式：
 * 1. 微信一键登录（获取昵称头像）
 * 2. 微信手机号快速登录（无需输入，一键获取手机号）
 */

const app = getApp();

Page({
  data: {
    loading: false,
    loadingText: '正在登录...',
    currentTab: 'wechat',
    agreed: true,
  },

  onLoad() {
    if (app.isLoggedIn()) {
      this._goBackOrHome();
    }
  },

  /**
   * 切换登录方式Tab
   */
  onSwitchTab(e) {
    const tab = e.currentTarget.dataset.tab;
    this.setData({ currentTab: tab });
  },

  /**
   * 切换协议勾选状态
   */
  onToggleAgreement() {
    this.setData({ agreed: !this.data.agreed });
  },

  /**
   * 微信一键登录 - 获取昵称头像
   */
  onWechatLogin() {
    if (!this.data.agreed) {
      wx.showToast({ title: '请先阅读并同意用户协议', icon: 'none' });
      return;
    }

    if (this.data.loading) return;
    this.setData({ loading: true, loadingText: '正在获取授权...' });

    wx.getUserProfile({
      desc: '用于完善您的个人资料',
      success: (profileRes) => {
        const { avatarUrl, nickName } = profileRes.userInfo || {};

        this.setData({ loadingText: '正在登录...' });

        wx.login({
          success: (loginRes) => {
            const code = loginRes.code;

            wx.cloud.callFunction({
              name: 'authService',
              data: { action: 'login', code, nickName, avatarUrl },
              success: (res) => {
                const result = res.result;
                if (result.code !== 0) {
                  this._showError(result.message || '登录失败');
                  return;
                }

                app.setUserContext(result.data);

                const record = { ...result.data };
                record.nickName = nickName;
                record.avatarUrl = avatarUrl;
                wx.setStorageSync('userRecord', record);

                wx.showToast({ title: '登录成功', icon: 'success', duration: 1200 });
                setTimeout(() => this._goBackOrHome(), 1000);
              },
              fail: () => {
                this._showError('服务暂时不可用，请稍后重试');
              },
            });
          },
          fail: () => {
            this._showError('微信授权失败，请重试');
          },
        });
      },
      fail: () => {
        this.setData({ loading: false });
      },
    });
  },

  /**
   * 微信手机号快速登录
   * 使用微信官方手机号快速验证组件，用户点击后直接获取手机号完成登录
   */
  onGetPhoneNumber(e) {
    if (!this.data.agreed) {
      wx.showToast({ title: '请先阅读并同意用户协议', icon: 'none' });
      return;
    }

    if (this.data.loading) return;

    const { errMsg, code, errno } = e.detail || {};

    // 检查是否成功获取 code
    if (errMsg && errMsg.indexOf('fail') !== -1) {
      // 用户拒绝或失败
      if (errno === -12005) {
        wx.showToast({ title: '用户拒绝授权手机号', icon: 'none' });
      } else {
        wx.showToast({ title: '获取手机号失败，请重试', icon: 'none' });
      }
      return;
    }

    if (!code) {
      wx.showToast({ title: '获取授权失败，请重试', icon: 'none' });
      return;
    }

    this.setData({ loading: true, loadingText: '正在验证手机号...' });

    // 调用云函数，使用微信动态令牌完成登录
    wx.cloud.callFunction({
      name: 'authService',
      data: { action: 'phoneQuickLogin', code },
      success: (res) => {
        const result = res.result || {};
        if (result.code !== 0) {
          this._showError(result.message || '登录失败');
          return;
        }

        app.setUserContext(result.data);
        wx.setStorageSync('userRecord', result.data);

        wx.showToast({ title: '登录成功', icon: 'success', duration: 1200 });
        setTimeout(() => this._goBackOrHome(), 1000);
      },
      fail: () => {
        this._showError('服务暂时不可用，请稍后重试');
      },
    });
  },

  /**
   * 用户协议
   */
  onUserAgreement() {
    wx.showModal({
      title: '用户协议',
      content: '这里是用户协议的内容...\n（开发中）',
      showCancel: false,
    });
  },

  /**
   * 隐私政策
   */
  onPrivacyPolicy() {
    wx.showModal({
      title: '隐私政策',
      content: '这里是隐私政策的内容...\n（开发中）',
      showCancel: false,
    });
  },

  // ---- Private Methods ----

  _goBackOrHome() {
    this.setData({ loading: false });
    const pages = getCurrentPages();
    if (pages.length >= 2) {
      wx.navigateBack();
    } else {
      wx.switchTab({ url: '/pages/home/index' });
    }
  },

  _showError(msg) {
    this.setData({ loading: false, loadingText: '' });
    wx.showToast({ title: msg, icon: 'none', duration: 2000 });
  },
});
