/**
 * 拼豆商城 - pages/beads/index.js
 *
 * 功能：展示豆子商品目录，支持分类筛选、加购
 */

Page({
  data: {
    keyword: '',
    currentCat: 'all',
    categories: [
      { id: 'all', name: '全部' },
      { id: 'color', name: '单色豆' },
      { id: 'mixed', name: '混色包' },
      { id: 'tool', name: '工具' },
      { id: 'frame', name: '相框' },
      { id: 'kit', name: '材料包' },
    ],
    products: [],
    allProducts: [
      { id: 'P001', name: '马卡龙单色豆 1000颗', desc: '32色可选', price: 28, unit: '包', coverLetter: '豆', tag: '热卖', category: 'color' },
      { id: 'P002', name: '莫兰迪混色包', desc: '30色 · 1500颗', price: 68, unit: '包', coverLetter: '彩', tag: '新品', category: 'mixed' },
      { id: 'P003', name: '基础熨烫工具套装', desc: '包含熨斗+底纸+说明书', price: 45, unit: '套', coverLetter: '工', tag: '', category: 'tool' },
      { id: 'P004', name: 'A5 透明相框', desc: '适合20×20cm图案', price: 35, unit: '个', coverLetter: '框', tag: '', category: 'frame' },
      { id: 'P005', name: '新手入门材料包', desc: '含豆子+熨斗+底纸+图解', price: 88, unit: '套', coverLetter: '入', tag: '推荐', category: 'kit' },
      { id: 'P006', name: '粉色系单色豆套装', desc: '20色 · 500颗/色', price: 58, unit: '套', coverLetter: '粉', tag: '', category: 'color' },
      { id: 'P007', name: '星空渐变混色包', desc: '15色 · 渐变设计', price: 78, unit: '包', coverLetter: '星', tag: '新品', category: 'mixed' },
      { id: 'P008', name: '迷你熨斗', desc: '便携款 · 适合小图案', price: 25, unit: '个', coverLetter: '烫', tag: '', category: 'tool' },
    ],
  },

  onLoad() {
    this.setData({ products: this.data.allProducts });
  },

  onSelectCat(e) {
    const cat = e.currentTarget.dataset.id;
    this.setData({ currentCat: cat });
    if (cat === 'all') {
      this.setData({ products: this.data.allProducts });
    } else {
      this.setData({ products: this.data.allProducts.filter(p => p.category === cat) });
    }
  },

  onSearch(e) {
    const kw = e.detail.toLowerCase();
    if (!kw) {
      this.setData({ products: this.data.allProducts });
      return;
    }
    const filtered = this.data.allProducts.filter(p =>
      p.name.toLowerCase().includes(kw) || p.desc.toLowerCase().includes(kw)
    );
    this.setData({ products: filtered });
  },

  onProductTap(e) {
    const id = e.currentTarget.dataset.id;
    wx.showToast({ title: '查看商品 ' + id, icon: 'none' });
  },

  onAddCart(e) {
    const id = e.currentTarget.dataset.id;
    wx.showToast({ title: '已加入购物车', icon: 'success', duration: 1200 });
  },
});
