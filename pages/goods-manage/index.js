const app = getApp();

Page({
  data: {
    storeId: '',
    storeName: '我的门店',
    totalGoods: 0,
    onlineGoods: 0,
    offlineGoods: 0,
    currentTab: 'all',
    goodsList: [],
    loading: false,
    formVisible: false,
    editingGoods: null,
    submitting: false,
    categories: [
      { label: '图案定制', value: 'pattern' },
      { label: '材料包', value: 'materials' },
      { label: '工具', value: 'tools' },
      { label: '服务', value: 'service' },
    ],
    formData: {
      name: '',
      category: 'pattern',
      price: '',
      originalPrice: '',
      desc: '',
      tags: '',
      stock: 100,
      cover: ''
    }
  },

  onLoad: function() {
    this.initStore();
  },

  onShow: function() {
    this.initStore();
  },

  initStore: function() {
    const userRecord = wx.getStorageSync('userRecord') || {};
    const openid = userRecord.openid || '';

    if (!openid) {
      wx.showToast({ title: '请先登录', icon: 'none' });
      setTimeout(() => {
        wx.navigateTo({ url: '/pages/login/index' });
      }, 1500);
      return;
    }

    this.setData({ openid });
    this.loadBossStore(openid);
  },

  loadBossStore: function(openid) {
    const db = wx.cloud.database();

    db.collection('stores').where({
      bossOpenid: openid,
      status: 'active'
    }).get().then(res => {
      if (res.data && res.data.length > 0) {
        const store = res.data[0];
        this.setData({
          storeId: store._id,
          storeName: store.name
        });
        this.loadGoods();
      } else {
        this.setData({
          storeId: '',
          storeName: '我的门店（未开通）',
          goodsList: [],
          totalGoods: 0,
          onlineGoods: 0,
          offlineGoods: 0
        });
      }
    }).catch(err => {
      console.error('加载门店信息失败:', err);
      this.setData({
        storeId: '',
        storeName: '我的门店'
      });
    });
  },

  loadGoods: function() {
    const storeId = this.data.storeId;
    if (!storeId) return;

    this.setData({ loading: true });
    const db = wx.cloud.database();
    const _ = db.command;

    let query = {
      storeId: storeId,
      status: _.neq('deleted')
    };

    if (this.data.currentTab !== 'all') {
      query.status = this.data.currentTab;
    }

    db.collection('goods').where(query).orderBy('createTime', 'desc').get().then(res => {
      const goods = res.data || [];
      const onlineGoods = goods.filter(g => g.status === 'online').length;
      const offlineGoods = goods.filter(g => g.status === 'offline').length;

      this.setData({
        goodsList: goods,
        totalGoods: goods.length,
        onlineGoods: onlineGoods,
        offlineGoods: offlineGoods,
        loading: false
      });
    }).catch(err => {
      console.error('加载商品失败:', err);
      this.setData({ loading: false });
      wx.showToast({ title: '加载商品失败', icon: 'none' });
    });
  },

  onTabChange: function(e) {
    const tab = e.detail.name;
    this.setData({ currentTab: tab });
    this.loadGoods();
  },

  onAddGoods: function() {
    if (!this.data.storeId) {
      wx.showToast({ title: '请先开通门店', icon: 'none' });
      return;
    }
    this.setData({
      formVisible: true,
      editingGoods: null,
      formData: {
        name: '',
        category: 'pattern',
        price: '',
        originalPrice: '',
        desc: '',
        tags: '',
        stock: 100,
        cover: ''
      }
    });
  },

  onEditGoods: function(e) {
    const goods = e.currentTarget.dataset.goods;
    this.setData({
      formVisible: true,
      editingGoods: goods,
      formData: {
        name: goods.name || '',
        category: goods.category || 'pattern',
        price: goods.price ? goods.price.toString() : '',
        originalPrice: goods.originalPrice ? goods.originalPrice.toString() : '',
        desc: goods.desc || '',
        tags: goods.tags ? goods.tags.join(',') : '',
        stock: goods.stock || 0,
        cover: goods.cover || ''
      }
    });
  },

  onCloseForm: function() {
    this.setData({ formVisible: false });
  },

  onFieldChange: function(e) {
    const field = e.currentTarget.dataset.field;
    const value = e.detail;
    const formData = this.data.formData;
    formData[field] = value;
    this.setData({ formData });
  },

  onSelectCategory: function(e) {
    const category = e.currentTarget.dataset.category;
    const formData = this.data.formData;
    formData.category = category;
    this.setData({ formData });
  },

  onChooseImage: function() {
    wx.chooseMedia({
      count: 1,
      mediaType: ['image'],
      sourceType: ['album', 'camera'],
      success: (res) => {
        const tempFilePath = res.tempFiles[0].tempFilePath;
        this.uploadImage(tempFilePath);
      }
    });
  },

  uploadImage: function(filePath) {
    wx.showLoading({ title: '上传中...' });

    const cloudPath = `goods/${Date.now()}_${Math.random().toString(36).substr(2, 9)}.jpg`;

    wx.cloud.uploadFile({
      cloudPath: cloudPath,
      filePath: filePath,
      success: (res) => {
        wx.hideLoading();
        const fileID = res.fileID;
        const formData = this.data.formData;
        formData.cover = fileID;
        this.setData({ formData });
        wx.showToast({ title: '上传成功', icon: 'success' });
      },
      fail: (err) => {
        wx.hideLoading();
        console.error('上传图片失败:', err);
        wx.showToast({ title: '上传失败', icon: 'none' });
      }
    });
  },

  onSubmitForm: function() {
    const formData = this.data.formData;

    if (!formData.name || !formData.price) {
      wx.showToast({ title: '请填写必填项', icon: 'none' });
      return;
    }

    const price = parseFloat(formData.price);
    if (isNaN(price) || price <= 0) {
      wx.showToast({ title: '请输入有效的价格', icon: 'none' });
      return;
    }

    this.setData({ submitting: true });

    const db = wx.cloud.database();

    const goodsData = {
      name: formData.name,
      category: formData.category,
      price: price,
      originalPrice: formData.originalPrice ? parseFloat(formData.originalPrice) : 0,
      desc: formData.desc || '',
      tags: formData.tags ? formData.tags.split(',').map(t => t.trim()).filter(t => t) : [],
      stock: parseInt(formData.stock) || 0,
      cover: formData.cover || '',
      updateTime: db.serverDate()
    };

    if (this.data.editingGoods) {
      db.collection('goods').doc(this.data.editingGoods._id).update({
        data: goodsData
      }).then(res => {
        this.setData({ submitting: false, formVisible: false });
        wx.showToast({ title: '修改成功', icon: 'success' });
        this.loadGoods();
      }).catch(err => {
        this.setData({ submitting: false });
        console.error('修改商品失败:', err);
        wx.showToast({ title: '修改失败', icon: 'none' });
      });
    } else {
      goodsData.storeId = this.data.storeId;
      goodsData.bossOpenid = this.data.openid;
      goodsData.status = 'online';
      goodsData.sales = 0;
      goodsData.createTime = db.serverDate();

      db.collection('goods').add({
        data: goodsData
      }).then(res => {
        this.setData({ submitting: false, formVisible: false });
        wx.showToast({ title: '添加成功', icon: 'success' });
        this.loadGoods();
      }).catch(err => {
        this.setData({ submitting: false });
        console.error('添加商品失败:', err);
        wx.showToast({ title: '添加失败', icon: 'none' });
      });
    }
  },

  onToggleStatus: function(e) {
    const goods = e.currentTarget.dataset.goods;
    const newStatus = goods.status === 'online' ? 'offline' : 'online';
    const action = newStatus === 'online' ? '上架' : '下架';

    wx.showModal({
      title: '确认' + action,
      content: `确定要${action}商品「${goods.name}」吗？`,
      success: (res) => {
        if (res.confirm) {
          this.updateGoodsStatus(goods._id, newStatus);
        }
      }
    });
  },

  updateGoodsStatus: function(goodsId, status) {
    const db = wx.cloud.database();

    db.collection('goods').doc(goodsId).update({
      data: {
        status: status,
        updateTime: db.serverDate()
      }
    }).then(res => {
      wx.showToast({ title: '操作成功', icon: 'success' });
      this.loadGoods();
    }).catch(err => {
      console.error('更新状态失败:', err);
      wx.showToast({ title: '操作失败', icon: 'none' });
    });
  },

  onDeleteGoods: function(e) {
    const goods = e.currentTarget.dataset.goods;

    wx.showModal({
      title: '确认删除',
      content: `确定要删除商品「${goods.name}」吗？此操作不可恢复。`,
      success: (res) => {
        if (res.confirm) {
          this.deleteGoods(goods._id);
        }
      }
    });
  },

  deleteGoods: function(goodsId) {
    const db = wx.cloud.database();

    db.collection('goods').doc(goodsId).update({
      data: {
        status: 'deleted',
        updateTime: db.serverDate()
      }
    }).then(res => {
      wx.showToast({ title: '删除成功', icon: 'success' });
      this.loadGoods();
    }).catch(err => {
      console.error('删除商品失败:', err);
      wx.showToast({ title: '删除失败', icon: 'none' });
    });
  },

  onApplyStore: function() {
    wx.showToast({ title: '门店申请功能开发中', icon: 'none' });
  },

  onBack: function() {
    wx.navigateBack();
  }
});
