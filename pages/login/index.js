/**
 * 登录页 - pages/login/index.js
 *
 * 流程：
 * 1. 微信一键登录（推荐）：调用 wx.login() 获取 code，提交到 authService
 * 2. 游客体验：跳过登录，直接以 customer 角色进入
 *
 * 登录成功后：
 * - 保存用户信息到 app.globalData
 * - 跳转回上一页或首页
 */

const app = getApp();

Page({
  data: {
    loading: false,
    loadingText: '正在登录...',

    // 微信用户信息（用户点击授权后填充）
    userInfo: null,
    hasUserInfo: false,

    // 角色（当前固定为 customer，未来由 Web 端管理员分配）
    roles: [
      { value: 'customer', label: '顾客', desc: 'AI生成，下单定制', checked: true },
    ],
    currentRole: 'customer',
  },

  onLoad(options) {
    // 检查是否已登录
    if (app.isLoggedIn()) {
      this._goBackOrHome();
      return;
    }

    // 恢复本地缓存的用户信息
    const cached = wx.getStorageSync('userRecord');
    if (cached) {
      this.setData({ userInfo: cached, hasUserInfo: true });
    }
  },

  /**
   * 微信一键登录（推荐）
   * 使用 wx.getUserProfile 获取用户昵称和头像，再调用 wx.login 获取 code
   */
  onWechatLogin() {
    if (this.data.loading) return;

    this.setData({ loading: true, loadingText: '正在获取微信授权...' });

    // 先获取 code
    wx.login({
      success: (loginRes) => {
        if (!loginRes.code) {
          this._showError('获取登录凭证失败，请重试');
          return;
        }

        // 获取用户信息（需要用户手动点击授权按钮）
        wx.getUserProfile({
          desc: '用于完善您的个人资料和下单体验',
          success: (profileRes) => {
            const { nickName, avatarUrl } = profileRes.userInfo;
            this._doLogin(loginRes.code, nickName, avatarUrl);
          },
          fail: (err) => {
            // 用户拒绝授权，仍可用 code 登录（昵称为默认名）
            console.warn('[login] 用户拒绝获取个人信息', err);
            this._doLogin(loginRes.code, null, null);
          },
        });
      },
      fail: (err) => {
        this._showError('微信登录失败，请检查网络');
      },
    });
  },

  /**
   * 调用云函数完成登录
   * @param {string} code - 微信登录凭证
   * @param {string|null} nickName - 微信昵称
   * @param {string|null} avatarUrl - 微信头像
   */
  _doLogin(code, nickName, avatarUrl) {
    this.setData({ loadingText: '正在验证身份...' });

    wx.cloud.callFunction({
      name: 'authService',
      data: {
        action: 'login',
        code,
        nickName,
        avatarUrl,
      },
      success: (res) => {
        if (res.statusCode !== 200) {
          this._showError('网络请求失败，请重试');
          return;
        }

        const result = res.result;

        if (result.code !== 0) {
          this._showError(result.message || '登录失败');
          return;
        }

        // 登录成功：保存用户上下文
        app.setUserContext(result.data);

        wx.showToast({
          title: '登录成功',
          icon: 'success',
          duration: 1200,
        });

        setTimeout(() => this._goBackOrHome(), 1000);
      },
      fail: (err) => {
        console.error('[login] 调用 authService 失败', err);

        // 网络异常降级：本地游客模式（用于调试）
        if (err.errno === -404011 || err.errno === -404012) {
          console.warn('[login] 云函数不可用，降级为本地游客模式');
          this._fallbackGuestLogin();
          return;
        }

        this._showError('服务暂时不可用，请稍后重试');
      },
    });
  },

  /**
   * 网络异常时的降级游客登录（仅用于开发调试）
   */
  _fallbackGuestLogin() {
    const guestUser = {
      userId: 'guest_' + Date.now(),
      openid: 'guest_' + Date.now(),
      unionid: null,
      nickName: '游客',
      avatarUrl: '',
      role: 'customer',
      ownerId: null,
    };

    app.setUserContext(guestUser);

    wx.showToast({
      title: '游客模式（调试）',
      icon: 'none',
      duration: 2000,
    });

    setTimeout(() => this._goBackOrHome(), 1500);
  },

  /**
   * 游客快速体验
   */
  onQuick() {
    if (this.data.loading) return;

    const guestUser = {
      userId: 'guest_' + Date.now(),
      openid: 'guest_' + Date.now(),
      unionid: null,
      nickName: '游客',
      avatarUrl: '',
      role: 'customer',
      ownerId: null,
    };

    app.setUserContext(guestUser);

    wx.showToast({
      title: '登录成功',
      icon: 'success',
      duration: 800,
    });

    setTimeout(() => this._goBackOrHome(), 800);
  },

  /**
   * 登录成功后跳转
   * 优先返回上一页，否则跳转首页
   */
  _goBackOrHome() {
    const pages = getCurrentPages();
    if (pages.length >= 2) {
      const prevPage = pages[pages.length - 2];
      prevPage.onLoad && prevPage.onLoad(prevPage.options);
      wx.navigateBack();
    } else {
      wx.switchTab({ url: '/pages/home/index' });
    }
  },

  /**
   * 显示错误提示
   */
  _showError(msg) {
    this.setData({ loading: false, loadingText: '' });
    wx.showToast({ title: msg, icon: 'none', duration: 2000 });
  },
});
