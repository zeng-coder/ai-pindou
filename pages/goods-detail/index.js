const app = getApp();

Page({
  data: {
    storeId: '',
    goods: {
      id: '',
      name: '',
      price: '',
      originalPrice: '',
      discount: '',
      desc: '',
      detail: '',
      letter: '',
      color1: '',
      color2: '',
      tags: [],
      sizes: ['16×16', '32×32', '48×48', '64×64'],
      colors: ['8色', '12色', '16色', '20色以上'],
      selectedSize: '32×32',
      selectedColor: '12色',
    },
    quantity: 1,
  },

  onLoad: function(options) {
    var id = options.id || 'P001';
    var storeId = options.storeId || '';
    this.setData({ storeId: storeId });
    this.loadGoods(id, storeId);
  },

  loadGoods: function(id, storeId) {
    if (storeId) {
      this.loadGoodsFromDb(id, storeId);
    } else {
      this.loadGoodsFromMock(id);
    }
  },

  loadGoodsFromDb: function(id, storeId) {
    const db = wx.cloud.database();

    db.collection('goods').where({
      _id: id,
      storeId: storeId,
      status: 'online'
    }).get().then(res => {
      if (res.data && res.data.length > 0) {
        const item = res.data[0];
        const goods = {
          id: item._id,
          name: item.name,
          price: item.price.toFixed(2),
          originalPrice: item.originalPrice ? item.originalPrice.toFixed(2) : '',
          discount: item.originalPrice && item.price < item.originalPrice
            ? Math.round(item.price / item.originalPrice * 10) + '折'
            : '',
          desc: item.desc || '',
          detail: this.generateDetailText(item),
          letter: item.cover ? '' : (item.name.charAt(0) || '商'),
          color1: '#FFB5BA',
          color2: '#FF8A95',
          tags: item.tags || [],
          cover: item.cover || '',
          stock: item.stock || 0,
          category: item.category || 'pattern'
        };
        this.setData({ goods: goods, quantity: 1 });
      } else {
        this.loadGoodsFromMock(id);
      }
    }).catch(err => {
      console.error('加载商品失败:', err);
      this.loadGoodsFromMock(id);
    });
  },

  generateDetailText: function(item) {
    let text = '【商品说明】\n\n' + (item.desc || '暂无详细描述') + '\n\n';
    text += '【分类】' + this.getCategoryName(item.category) + '\n';
    text += '【库存】' + (item.stock > 0 ? '有货' : '缺货') + '\n';
    return text;
  },

  getCategoryName: function(category) {
    const map = {
      'pattern': '图案定制',
      'materials': '材料包',
      'tools': '工具',
      'service': '服务'
    };
    return map[category] || '其他';
  },

  loadGoodsFromMock: function(id) {
    var goodsData = {};
    goodsData['P001'] = {
      id: 'P001',
      name: '可爱猫咪像素画图案定制',
      price: '88.00',
      originalPrice: '128.00',
      discount: '7折',
      letter: '🐱',
      color1: '#FFB5BA',
      color2: '#FF8A95',
      desc: '32×32像素规格，共使用12种颜色。适合作为手机壳、钥匙扣等小物件的装饰。',
      detail: '【图案说明】\n\n本产品为电子图案文件，发送至您的邮箱或微信。\n\n【规格选择】\n• 16×16：适合小挂件、钥匙扣\n• 32×32：适合手机壳、杯垫\n• 48×48：适合相框、摆件\n• 64×64：适合大型壁画、抱枕\n\n【颜色数量】\n颜色越多，还原度越高，难度也越大。\n\n【发货说明】\n下单后24小时内发送图案文件，如需修改可联系客服。',
      tags: ['可爱', '动物', '入门级', '热销'],
    };
    goodsData['P002'] = {
      id: 'P002',
      name: '动漫角色像素画图案定制',
      price: '128.00',
      originalPrice: '',
      discount: '',
      letter: '🎭',
      color1: '#B5DEFF',
      color2: '#7DC4FF',
      desc: '48×48像素规格，共使用16种颜色。经典动漫角色像素画复刻。',
      detail: '【图案说明】\n\n本产品为电子图案文件，包含详细颜色代码和拼制教程。\n\n【支持的角色类型】\n• 宝可梦系列\n• 马里奥系列\n• 宫崎骏作品\n• 其他经典动漫角色\n\n【发货说明】\n请在备注中填写您想要的角色名称，我们会尽快与您确认。',
      tags: ['动漫', '角色', '进阶', '新品'],
    };
    goodsData['P003'] = {
      id: 'P003',
      name: '风景插画像素画图案',
      price: '68.00',
      originalPrice: '',
      discount: '',
      letter: '🌄',
      color1: '#FFE5B5',
      color2: '#FFC870',
      desc: '32×32像素规格，共使用8种颜色。简约风格的风景图案。',
      detail: '【图案说明】\n\n包含日出、山景、海岸等多种风景主题。\n\n【适用场景】\n• 家居装饰画\n• 礼物包装\n• 手工教学素材',
      tags: ['风景', '简约', '入门'],
    };
    goodsData['P004'] = {
      id: 'P004',
      name: '文字定制图案',
      price: '38.00',
      originalPrice: '',
      discount: '',
      letter: '💬',
      color1: '#D4B5FF',
      color2: '#B57DFF',
      desc: '自定义文字内容，支持多种字体风格。',
      detail: '【可定制的文字类型】\n• 生日祝福语\n• 人名/昵称\n• 励志标语\n• 品牌logo\n\n【定制流程】\n1. 选择基础字体\n2. 填写文字内容\n3. 选择颜色数量\n4. 确认下单\n\n【备注】\n请在订单备注中填写您想要的文字内容。',
      tags: ['文字', '定制', '个性'],
    };

    var defaultGoods = goodsData['P001'];
    var goods = goodsData[id] || defaultGoods;

    this.setData({
      goods: goods,
      quantity: 1
    });
  },

  selectSize: function(e) {
    var size = e.currentTarget.dataset.size;
    var goods = this.data.goods;
    goods.selectedSize = size;
    this.setData({ goods: goods });
  },

  selectColor: function(e) {
    var color = e.currentTarget.dataset.color;
    var goods = this.data.goods;
    goods.selectedColor = color;
    this.setData({ goods: goods });
  },

  decreaseQty: function() {
    var qty = this.data.quantity;
    if (qty > 1) {
      qty--;
      this.setData({ quantity: qty });
    }
  },

  increaseQty: function() {
    var qty = this.data.quantity;
    qty++;
    this.setData({ quantity: qty });
  },

  addToCart: function() {
    if (!app.isLoggedIn()) {
      wx.navigateTo({ url: '/pages/login/index' });
      return;
    }
    wx.showToast({ title: '已加入购物车', icon: 'success' });
  },

  buyNow: function() {
    if (!app.isLoggedIn()) {
      wx.navigateTo({ url: '/pages/login/index' });
      return;
    }
    wx.showToast({ title: '正在跳转到订单页', icon: 'none' });
  },
});
