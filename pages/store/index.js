const app = getApp();

Page({
  data: {
    currentCate: 'all',
    currentStoreId: '',
    currentStoreName: '',
    storeSelectorVisible: false,
    noStoreSelected: true,
    stores: [],
    products: [],
    hotProducts: [],
    banners: [
      { title: '新学期特惠', subtitle: '全场材料包8折起', btn: '立即选购', icon: '🎒', color1: '#FF7EB3', color2: '#E07A5F' },
      { title: 'AI定制图案', subtitle: '上传图片一键生成', btn: '体验AI', icon: '🤖', color1: '#A18CD1', color2: '#7EC8E3' },
      { title: '新品上架', subtitle: '全新拼豆工具套装', btn: '去看看', icon: '🛠', color1: '#7EC8E3', color2: '#A18CD1' },
    ],
  },

  onLoad: function() {
    this.initStore();
  },

  onShow: function() {
    this.initStore();
  },

  initStore: function() {
    const cachedStore = wx.getStorageSync('currentStore');
    if (cachedStore && cachedStore._id) {
      this.setData({
        currentStoreId: cachedStore._id,
        currentStoreName: cachedStore.name || '门店',
        noStoreSelected: false
      });
    } else {
      this.setData({ noStoreSelected: true });
    }
    this.loadProducts();
  },

  loadProducts: function() {
    const storeId = this.data.currentStoreId;

    if (!storeId) {
      this.setData({
        hotProducts: [],
        products: [],
        noStoreSelected: true
      });
      return;
    }

    this.setData({ noStoreSelected: false });

    const db = wx.cloud.database();
    const _ = db.command;

    db.collection('goods').where({
      storeId: storeId,
      status: 'online'
    }).get().then(res => {
      const goods = res.data;
      if (goods.length === 0) {
        this.setData({
          hotProducts: [],
          products: []
        });
        return;
      }

      const products = goods.map(item => ({
        id: item._id,
        name: item.name,
        letter: item.cover ? '' : (item.name.charAt(0) || '商'),
        price: item.price.toFixed(2),
        originalPrice: item.originalPrice ? item.originalPrice.toFixed(2) : '',
        sales: item.sales || 0,
        tag: item.tags && item.tags.length > 0 ? item.tags[0] : '',
        desc: item.desc || '',
        color1: '#FFB5BA',
        color2: '#FF8A95',
        cover: item.cover
      }));

      const hotProducts = products.slice(0, 4);
      this.setData({ products, hotProducts });
    }).catch(err => {
      console.error('加载商品失败:', err);
      wx.showToast({ title: '加载失败，请下拉刷新', icon: 'none' });
    });
  },

  onTapStoreSelector: function() {
    this.setData({ storeSelectorVisible: true });
  },

  onStoreSelect: function(e) {
    const store = e.detail.store;
    this.setData({
      currentStoreId: store._id,
      currentStoreName: store.name,
      storeSelectorVisible: false,
      noStoreSelected: false
    });
    wx.setStorageSync('currentStore', store);
    this.loadProducts();
  },

  onStoreSelectorClose: function() {
    this.setData({ storeSelectorVisible: false });
  },

  switchCate: function(e) {
    var cate = e.currentTarget.dataset.cate;
    this.setData({ currentCate: cate });
    this.filterProductsByCategory(cate);
  },

  filterProductsByCategory: function(category) {
    if (!this.data.currentStoreId) {
      return;
    }

    const db = wx.cloud.database();
    const _ = db.command;
    let query = {
      storeId: this.data.currentStoreId,
      status: 'online'
    };

    if (category !== 'all') {
      query.category = category;
    }

    db.collection('goods').where(query).get().then(res => {
      const products = res.data.map(item => ({
        id: item._id,
        name: item.name,
        letter: item.cover ? '' : (item.name.charAt(0) || '商'),
        price: item.price.toFixed(2),
        originalPrice: item.originalPrice ? item.originalPrice.toFixed(2) : '',
        sales: item.sales || 0,
        tag: item.tags && item.tags.length > 0 ? item.tags[0] : '',
        desc: item.desc || '',
        color1: '#FFB5BA',
        color2: '#FF8A95',
        cover: item.cover
      }));
      this.setData({ products });
    }).catch(err => {
      console.error('筛选商品失败:', err);
    });
  },

  goDetail: function(e) {
    var id = e.currentTarget.dataset.id;
    const storeId = this.data.currentStoreId;
    let url = '/pages/goods-detail/index?id=' + id;
    if (storeId) {
      url += '&storeId=' + storeId;
    }
    wx.navigateTo({ url: url });
  },

  viewMore: function() {
    wx.showToast({ title: '查看更多商品', icon: 'none' });
  },

  toggleFilter: function() {
    wx.showToast({ title: '筛选功能开发中', icon: 'none' });
  },

  onPullDownRefresh: function() {
    this.loadProducts();
    setTimeout(function() {
      wx.stopPullDownRefresh();
    }, 500);
  },
});
