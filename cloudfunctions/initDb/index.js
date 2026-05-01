/**
 * initDb - 初始化数据库集合 + 种子数据
 * 创建所有集合，并插入测试门店和商品数据
 * event.force: true 时强制重新播种（清除已有种子数据）
 */

const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();

// 需要创建的集合列表
const COLLECTIONS = ['users', 'orders', 'collects', 'works', 'stores', 'goods'];

// 测试用 bossOpenid（管理员可后续在控制台修改为真实 openid）
const TEST_BOSS_OPENID = 'seed_admin_openid_placeholder';

// 种子门店数据
const SEED_STORES = [
  // ===== 北京 =====
  {
    name: '莫愁拼豆旗舰店',
    desc: '二次元手作天堂 · 原创图案设计',
    avatar: '',
    bossOpenid: TEST_BOSS_OPENID,
    city: '北京',
    location: {
      type: 'Point',
      coordinates: [116.404, 39.915]
    },
    address: '北京市朝阳区建国路88号',
    phone: '13800001001',
    status: 'active',
    createTime: new Date()
  },
  {
    name: '樱花拼豆工坊',
    desc: '治愈系拼豆专门店 · 日系风格',
    avatar: '',
    bossOpenid: TEST_BOSS_OPENID,
    city: '北京',
    location: {
      type: 'Point',
      coordinates: [116.417, 39.922]
    },
    address: '北京市东城区王府井大街200号',
    phone: '13800001002',
    status: 'active',
    createTime: new Date()
  },
  // ===== 仙桃 =====
  {
    name: '仙桃拼豆创意馆',
    desc: '江汉平原首家拼豆体验店',
    avatar: '',
    bossOpenid: TEST_BOSS_OPENID,
    city: '仙桃',
    location: {
      type: 'Point',
      coordinates: [113.454, 30.365]
    },
    address: '仙桃市沔阳大道88号',
    phone: '13800002001',
    status: 'active',
    createTime: new Date()
  },
  {
    name: '仙桃动漫手作坊',
    desc: '二次元周边 · 拼豆定制 · 手办材料',
    avatar: '',
    bossOpenid: TEST_BOSS_OPENID,
    city: '仙桃',
    location: {
      type: 'Point',
      coordinates: [113.442, 30.372]
    },
    address: '仙桃市钱沟路步行街56号',
    phone: '13800002002',
    status: 'active',
    createTime: new Date()
  }
];

// 种子商品模板（storeId 在运行时注入）
function getSeedGoods(storeIds) {
  return [
    // ===== 莫愁拼豆旗舰店（北京 - storeIds[0]） =====
    {
      storeId: storeIds[0], bossOpenid: TEST_BOSS_OPENID,
      name: '初音未来像素图案', desc: '48×48 · 16色', cover: '',
      price: 128.00, originalPrice: 168.00, category: 'pattern',
      tags: ['热销', '初音未来'], stock: 999, sales: 326,
      status: 'online', createTime: new Date(), updateTime: new Date()
    },
    {
      storeId: storeIds[0], bossOpenid: TEST_BOSS_OPENID,
      name: '鬼灭之刃角色套装', desc: '32×32 · 12色', cover: '',
      price: 88.00, category: 'pattern',
      tags: ['新品', '鬼灭之刃'], stock: 500, sales: 218,
      status: 'online', createTime: new Date(), updateTime: new Date()
    },
    {
      storeId: storeIds[0], bossOpenid: TEST_BOSS_OPENID,
      name: '豪华拼豆材料包', desc: '全套24色 · 含工具', cover: '',
      price: 198.00, originalPrice: 258.00, category: 'materials',
      tags: ['热卖', '新手推荐'], stock: 300, sales: 567,
      status: 'online', createTime: new Date(), updateTime: new Date()
    },
    // ===== 樱花拼豆工坊（北京 - storeIds[1]） =====
    {
      storeId: storeIds[1], bossOpenid: TEST_BOSS_OPENID,
      name: '樱花季限定图案', desc: '32×32 · 8色 · 春日限定', cover: '',
      price: 68.00, originalPrice: 88.00, category: 'pattern',
      tags: ['限定', '春季'], stock: 150, sales: 189,
      status: 'online', createTime: new Date(), updateTime: new Date()
    },
    {
      storeId: storeIds[1], bossOpenid: TEST_BOSS_OPENID,
      name: '治愈系小熊图案', desc: '20×20 · 6色 · 入门款', cover: '',
      price: 38.00, category: 'pattern',
      tags: ['入门', '可爱'], stock: 800, sales: 892,
      status: 'online', createTime: new Date(), updateTime: new Date()
    },
    // ===== 仙桃拼豆创意馆（仙桃 - storeIds[2]） =====
    {
      storeId: storeIds[2], bossOpenid: TEST_BOSS_OPENID,
      name: '仙桃特色沔阳图案', desc: '32×32 · 10色 · 本土原创', cover: '',
      price: 58.00, category: 'pattern',
      tags: ['本土', '原创'], stock: 300, sales: 156,
      status: 'online', createTime: new Date(), updateTime: new Date()
    },
    {
      storeId: storeIds[2], bossOpenid: TEST_BOSS_OPENID,
      name: '入门拼豆体验包', desc: '16×16 · 6色 · 适合新手', cover: '',
      price: 19.90, originalPrice: 29.90, category: 'materials',
      tags: ['体验', '新手'], stock: 600, sales: 423,
      status: 'online', createTime: new Date(), updateTime: new Date()
    },
    // ===== 仙桃动漫手作坊（仙桃 - storeIds[3]） =====
    {
      storeId: storeIds[3], bossOpenid: TEST_BOSS_OPENID,
      name: '定制图案设计服务', desc: '提供图片一键生成图案', cover: '',
      price: 29.90, category: 'service',
      tags: ['AI定制', '24h出图'], stock: 9999, sales: 1023,
      status: 'online', createTime: new Date(), updateTime: new Date()
    },
    {
      storeId: storeIds[3], bossOpenid: TEST_BOSS_OPENID,
      name: '星空渐变材料包', desc: '12色 · 夜光材质', cover: '',
      price: 148.00, originalPrice: 188.00, category: 'materials',
      tags: ['夜光', '限定'], stock: 100, sales: 67,
      status: 'online', createTime: new Date(), updateTime: new Date()
    },
    {
      storeId: storeIds[3], bossOpenid: TEST_BOSS_OPENID,
      name: '专业拼豆工具套装', desc: '熨斗+镊子+模板×5', cover: '',
      price: 158.00, category: 'tools',
      tags: ['必备', '专业'], stock: 200, sales: 445,
      status: 'online', createTime: new Date(), updateTime: new Date()
    }
  ];
}

async function createCollection(name) {
  try {
    await db.collection(name).add({
      data: { _init: true, createdAt: db.serverDate() },
    });
    const initRecord = await db.collection(name).where({ _init: true }).limit(1).get();
    if (initRecord.data && initRecord.data.length > 0) {
      await db.collection(name).doc(initRecord.data[0]._id).remove();
    }
    return { name, status: 'created' };
  } catch (error) {
    if (error.message && error.message.includes('not exists')) {
      try { await db.collection(name).aggregate().end(); } catch (e2) {}
    }
    return { name, status: 'error', message: error.message || String(error) };
  }
}

exports.main = async (event, context) => {
  const results = [];
  const forceReseed = event && event.force === true;

  // 1. 创建集合
  for (const name of COLLECTIONS) {
    console.log('Processing collection:', name);
    const result = await createCollection(name);
    console.log('Result:', JSON.stringify(result));
    results.push(result);
  }

  // 2. 强制重新播种：清除已有数据
  if (forceReseed) {
    try {
      const oldStores = await db.collection('stores').where({ status: 'active' }).get();
      for (const store of oldStores.data) {
        await db.collection('stores').doc(store._id).remove();
      }
      const oldGoods = await db.collection('goods').where({ status: 'online' }).get();
      for (const good of oldGoods.data) {
        await db.collection('goods').doc(good._id).remove();
      }
      console.log('已清除旧数据，准备重新播种');
    } catch (e) {
      console.log('清除旧数据失败:', e.message);
    }
  } else {
    // 检查是否已有种子数据
    try {
      const existingStores = await db.collection('stores').where({ status: 'active' }).count();
      if (existingStores.total > 0) {
        console.log('已有门店数据，跳过种子数据插入');
        return {
          code: 0,
          message: '数据库初始化完成（已有数据，跳过种子数据。如需重新播种请传 force: true）',
          data: results,
        };
      }
    } catch (e) {
      console.log('检查已有数据失败，继续插入种子数据:', e.message);
    }
  }

  // 3. 插入种子门店
  const storeIds = [];
  for (const store of SEED_STORES) {
    try {
      const res = await db.collection('stores').add({ data: store });
      storeIds.push(res._id);
      console.log('门店创建成功:', store.name, store.city, res._id);
    } catch (e) {
      console.error('门店创建失败:', store.name, e.message);
    }
  }

  // 4. 插入种子商品
  if (storeIds.length > 0) {
    const goods = getSeedGoods(storeIds);
    let goodsCreated = 0;
    for (const good of goods) {
      try {
        await db.collection('goods').add({ data: good });
        goodsCreated++;
      } catch (e) {
        console.error('商品创建失败:', good.name, e.message);
      }
    }
    console.log(`商品创建完成: ${goodsCreated}/${goods.length}`);
    results.push({ name: 'seed_goods', status: 'created', count: goodsCreated });
  }

  results.push({ name: 'seed_stores', status: 'created', count: storeIds.length });

  return {
    code: 0,
    message: '数据库初始化完成（含种子数据）',
    data: results,
  };
};
