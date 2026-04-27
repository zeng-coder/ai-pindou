/**
 * 员工管理页 - pages/staff/index.js
 *
 * 功能（老板角色）：
 * 1. 加载员工列表（调用 authService.getMyStaffList）
 * 2. 添加员工（调用 authService.addStaff）
 * 3. 移除员工（降级为顾客，调用 authService.removeStaff）
 *
 * 权限：仅 owner 角色可见此页面
 */

const app = getApp();

Page({
  data: {
    // 老板信息（从 globalData 恢复）
    userRecord: null,

    // 员工列表
    staffList: [],
    loading: false,
    loadingText: '',

    // 添加员工弹窗
    showAddModal: false,
    form: {
      phone: '',
    },
    adding: false,
  },

  onLoad(options) {
    this.checkOwner();
  },

  onShow() {
    this.checkOwner();
  },

  /**
   * 权限检查：仅 owner 可访问
   */
  checkOwner() {
    const userRecord = app.globalData.userRecord;

    if (!userRecord || app.globalData.role !== 'owner') {
      wx.showModal({
        title: '无权限',
        content: '仅老板账号可访问员工管理',
        showCancel: false,
        success: () => wx.navigateBack(),
      });
      return;
    }

    this.setData({ userRecord });
    this.loadStaffList();
  },

  /**
   * 从云函数加载员工列表
   */
  loadStaffList() {
    this.setData({ loading: true, loadingText: '加载中...' });

    const userRecord = this.data.userRecord;

    wx.cloud.callFunction({
      name: 'authService',
      data: {
        action: 'getMyStaffList',
        operatorRole: userRecord.role,
        operatorOpenId: userRecord.openid,
      },
      success: (res) => {
        const result = res.result || {};
        if (result.code === 0) {
          this.setData({ staffList: result.data || [] });
        } else {
          wx.showToast({ title: result.message || '加载失败', icon: 'none' });
        }
      },
      fail: (err) => {
        console.error('[staff] loadStaffList 失败', err);
        // 降级：显示空列表（可能云函数未部署）
        this.setData({ staffList: [] });
      },
      complete: () => {
        this.setData({ loading: false, loadingText: '' });
      },
    });
  },

  /**
   * 打开添加员工弹窗
   */
  onAdd() {
    this.setData({ showAddModal: true, form: { phone: '' } });
  },

  /**
   * 关闭弹窗
   */
  onCancel() {
    this.setData({ showAddModal: false });
  },

  /**
   * 手机号输入
   */
  onPhoneInput(e) {
    this.setData({ ['form.phone']: e.detail });
  },

  /**
   * 确认添加员工
   * 流程：在 Web 端由 admin 先创建员工账号 → 绑定 ownerOpenId → 此处可见
   */
  onConfirmAdd() {
    if (this.data.adding) return;

    const { phone } = this.data.form;
    if (!phone || !/^1[3-9]\d{9}$/.test(phone)) {
      wx.showToast({ title: '请输入正确的手机号', icon: 'none' });
      return;
    }

    this.setData({ adding: true });

    const userRecord = this.data.userRecord;

    wx.cloud.callFunction({
      name: 'authService',
      data: {
        action: 'addStaff',
        phone,
        operatorRole: userRecord.role,
        operatorOpenId: userRecord.openid,
        operatorOwnerId: userRecord.ownerId,
      },
      success: (res) => {
        const result = res.result || {};
        if (result.code === 0) {
          wx.showToast({ title: '添加成功', icon: 'success' });
          this.setData({ showAddModal: false });
          this.loadStaffList();
        } else if (result.code === 501) {
          // 尚未实现：提示在 Web 端添加
          wx.showModal({
            title: '添加员工',
            content: '请先联系管理员在 Web 管理后台添加员工账号，添加后可在下方列表中看到。',
            showCancel: false,
          });
        } else {
          wx.showToast({ title: result.message || '添加失败', icon: 'none' });
        }
      },
      fail: (err) => {
        console.error('[staff] addStaff 失败', err);
        wx.showToast({ title: '网络错误，请重试', icon: 'none' });
      },
      complete: () => {
        this.setData({ adding: false });
      },
    });
  },

  /**
   * 移除员工（降级为顾客）
   */
  onRemoveStaff(e) {
    const { id, openid, name } = e.currentTarget.dataset;

    wx.showModal({
      title: '确认移除',
      content: `确定要将「${name}」移除员工身份？该用户将恢复为普通顾客。`,
      success: (res) => {
        if (!res.confirm) return;

        const userRecord = this.data.userRecord;

        wx.cloud.callFunction({
          name: 'authService',
          data: {
            action: 'removeStaff',
            openid: openid || id,
            operatorRole: userRecord.role,
            operatorOpenId: userRecord.openid,
          },
          success: (res) => {
            const result = res.result || {};
            if (result.code === 0) {
              wx.showToast({ title: '已移除', icon: 'success' });
              this.loadStaffList();
            } else {
              wx.showToast({ title: result.message || '操作失败', icon: 'none' });
            }
          },
          fail: (err) => {
            console.error('[staff] removeStaff 失败', err);
            wx.showToast({ title: '网络错误', icon: 'none' });
          },
        });
      },
    });
  },
});
