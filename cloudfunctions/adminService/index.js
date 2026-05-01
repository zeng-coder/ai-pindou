/**
 * adminService - 管理后台云函数
 *
 * 为 Web 管理后台提供：
 * - 仪表盘统计（门店、商品、订单、营收）
 * - 门店 CRUD
 * - 商品管理（按门店）
 * - 员工管理（按门店）
 * - 订单查询（按门店/状态）
 * - 财务统计（按门店）
 */

const cloud = require('wx-server-sdk');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();
const _ = db.command;
const $ = db.command.aggregate;

// ============================================================
// getDashboard - 增强版仪表盘统计
// ============================================================
async function getDashboard(event) {
  try {
    const [
      usersCount, ownersCount, staffCount,
      storesCount, goodsCount, ordersCount,
      activeStoresCount
    ] = await Promise.all([
      db.collection('users').count(),
      db.collection('users').where({ role: 'owner' }).count(),
      db.collection('users').where({ role: 'staff' }).count(),
      db.collection('stores').count(),
      db.collection('goods').count(),
      db.collection('orders').count(),
      db.collection('stores').where({ status: 'active' }).count()
    ]);

    // 计算总营收：聚合所有订单的 totalAmount
    let totalRevenue = 0;
    try {
      const revenueRes = await db.collection('orders')
        .aggregate()
        .group({ _id: null, total: $.sum('$totalAmount') })
        .end();
      if (revenueRes.list && revenueRes.list.length > 0) {
        totalRevenue = revenueRes.list[0].total || 0;
      }
    } catch (e) {
      console.log('[adminService] 营收聚合失败（可能无订单数据）:', e.message);
    }

    // 最近10条订单
    let recentOrders = [];
    try {
      const ordersRes = await db.collection('orders')
        .orderBy('createdAt', 'desc')
        .limit(10)
        .get();
      recentOrders = ordersRes.data || [];
    } catch (e) {
      console.log('[adminService] 获取最近订单失败:', e.message);
    }

    return {
      code: 0,
      data: {
        totalUsers: usersCount.total,
        totalOwners: ownersCount.total,
        totalStaff: staffCount.total,
        totalStores: storesCount.total,
        totalGoods: goodsCount.total,
        totalOrders: ordersCount.total,
        activeStores: activeStoresCount.total,
        totalRevenue,
        recentOrders
      }
    };
  } catch (error) {
    console.error('[adminService] getDashboard:', error);
    return { code: 500, message: '获取仪表盘数据失败', type: 'DB_ERROR' };
  }
}

// ============================================================
// getStores - 门店列表（含统计）
// ============================================================
async function getStores(event) {
  const { page = 1, pageSize = 50, city, status, keyword } = event;

  try {
    const where = {};
    if (city) where.city = city;
    if (status) where.status = status;
    if (keyword) {
      where.name = db.RegExp({ regexp: keyword, options: 'i' });
    }

    const totalRes = await db.collection('stores').where(where).count();
    const storesRes = await db.collection('stores')
      .where(where)
      .orderBy('createTime', 'desc')
      .skip((page - 1) * pageSize)
      .limit(pageSize)
      .get();

    const stores = storesRes.data || [];

    // 为每个门店附加统计
    const enriched = await Promise.all(stores.map(async (store) => {
      const [goodsCount, ordersCount] = await Promise.all([
        db.collection('goods').where({ storeId: store._id, status: 'online' }).count(),
        db.collection('orders').where({ ownerId: store.bossOpenid }).count()
      ]);

      let revenue = 0;
      try {
        const revRes = await db.collection('orders')
          .aggregate()
          .match({ ownerId: store.bossOpenid })
          .group({ _id: null, total: $.sum('$totalAmount') })
          .end();
        if (revRes.list && revRes.list.length > 0) {
          revenue = revRes.list[0].total || 0;
        }
      } catch (e) { /* ignore */ }

      // 员工数
      let staffCount = 0;
      try {
        const staffRes = await db.collection('staffs')
          .where({ ownerOpenId: store.bossOpenid, deleted: _.neq(true) })
          .count();
        staffCount = staffRes.total;
      } catch (e) { /* ignore */ }

      return {
        ...store,
        goodsCount: goodsCount.total,
        ordersCount: ordersCount.total,
        staffCount,
        revenue
      };
    }));

    return {
      code: 0,
      data: {
        list: enriched,
        pagination: { page, pageSize, total: totalRes.total }
      }
    };
  } catch (error) {
    console.error('[adminService] getStores:', error);
    return { code: 500, message: '获取门店列表失败', type: 'DB_ERROR' };
  }
}

// ============================================================
// getStoreDetail - 门店详情
// ============================================================
async function getStoreDetail(event) {
  const { storeId } = event;
  if (!storeId) return { code: 400, message: '缺少 storeId', type: 'VALIDATION_ERROR' };

  try {
    const storeRes = await db.collection('stores').doc(storeId).get();
    if (!storeRes.data) return { code: 404, message: '门店不存在', type: 'NOT_FOUND' };

    const store = storeRes.data;

    const [goods, staffs, orders] = await Promise.all([
      db.collection('goods').where({ storeId, status: 'online' }).limit(50).get(),
      db.collection('staffs').where({ ownerOpenId: store.bossOpenid, deleted: _.neq(true) }).limit(50).get(),
      db.collection('orders').where({ ownerId: store.bossOpenid }).orderBy('createdAt', 'desc').limit(20).get()
    ]);

    let revenue = 0;
    try {
      const revRes = await db.collection('orders')
        .aggregate()
        .match({ ownerId: store.bossOpenid })
        .group({ _id: null, total: $.sum('$totalAmount') })
        .end();
      if (revRes.list && revRes.list.length > 0) revenue = revRes.list[0].total || 0;
    } catch (e) { /* ignore */ }

    return {
      code: 0,
      data: {
        store,
        goods: goods.data || [],
        staffs: staffs.data || [],
        recentOrders: orders.data || [],
        revenue
      }
    };
  } catch (error) {
    console.error('[adminService] getStoreDetail:', error);
    return { code: 500, message: '获取门店详情失败', type: 'DB_ERROR' };
  }
}

// ============================================================
// createStore - 创建门店
// ============================================================
async function createStore(event) {
  const { name, city, address, phone, desc, bossOpenid, location } = event;

  if (!name) return { code: 400, message: '请输入门店名称', type: 'VALIDATION_ERROR' };
  if (!city) return { code: 400, message: '请选择城市', type: 'VALIDATION_ERROR' };

  try {
    const data = {
      name,
      city,
      address: address || '',
      phone: phone || '',
      desc: desc || '',
      avatar: '',
      bossOpenid: bossOpenid || '',
      status: 'active',
      createTime: db.serverDate()
    };

    if (location && location.coordinates) {
      data.location = {
        type: 'Point',
        coordinates: location.coordinates
      };
    }

    const res = await db.collection('stores').add({ data });

    return {
      code: 0,
      message: '门店创建成功',
      data: { _id: res._id, ...data }
    };
  } catch (error) {
    console.error('[adminService] createStore:', error);
    return { code: 500, message: '创建门店失败', type: 'DB_ERROR' };
  }
}

// ============================================================
// updateStore - 更新门店信息
// ============================================================
async function updateStore(event) {
  const { storeId, name, city, address, phone, desc, bossOpenid, status, location } = event;
  if (!storeId) return { code: 400, message: '缺少 storeId', type: 'VALIDATION_ERROR' };

  try {
    const existing = await db.collection('stores').doc(storeId).get();
    if (!existing.data) return { code: 404, message: '门店不存在', type: 'NOT_FOUND' };

    const updateData = {};
    if (name !== undefined) updateData.name = name;
    if (city !== undefined) updateData.city = city;
    if (address !== undefined) updateData.address = address;
    if (phone !== undefined) updateData.phone = phone;
    if (desc !== undefined) updateData.desc = desc;
    if (bossOpenid !== undefined) updateData.bossOpenid = bossOpenid;
    if (status !== undefined) updateData.status = status;
    if (location && location.coordinates) {
      updateData.location = { type: 'Point', coordinates: location.coordinates };
    }

    await db.collection('stores').doc(storeId).update({ data: updateData });

    return { code: 0, message: '门店更新成功' };
  } catch (error) {
    console.error('[adminService] updateStore:', error);
    return { code: 500, message: '更新门店失败', type: 'DB_ERROR' };
  }
}

// ============================================================
// deleteStore - 删除门店（设为 closed）
// ============================================================
async function deleteStore(event) {
  const { storeId } = event;
  if (!storeId) return { code: 400, message: '缺少 storeId', type: 'VALIDATION_ERROR' };

  try {
    await db.collection('stores').doc(storeId).update({
      data: { status: 'closed' }
    });
    return { code: 0, message: '门店已关闭' };
  } catch (error) {
    console.error('[adminService] deleteStore:', error);
    return { code: 500, message: '删除门店失败', type: 'DB_ERROR' };
  }
}

// ============================================================
// getStoreStaff - 获取门店员工列表
// ============================================================
async function getStoreStaff(event) {
  const { storeId, bossOpenid } = event;
  if (!storeId && !bossOpenid) return { code: 400, message: '缺少 storeId 或 bossOpenid', type: 'VALIDATION_ERROR' };

  try {
    let ownerOpenId = bossOpenid;
    if (!ownerOpenId && storeId) {
      const storeRes = await db.collection('stores').doc(storeId).get();
      if (!storeRes.data) return { code: 404, message: '门店不存在', type: 'NOT_FOUND' };
      ownerOpenId = storeRes.data.bossOpenid;
    }

    const staffRes = await db.collection('staffs')
      .where({ ownerOpenId, deleted: _.neq(true) })
      .orderBy('createdAt', 'desc')
      .get();

    return { code: 0, data: staffRes.data || [] };
  } catch (error) {
    console.error('[adminService] getStoreStaff:', error);
    return { code: 500, message: '获取员工列表失败', type: 'DB_ERROR' };
  }
}

// ============================================================
// addStoreStaff - 添加员工到门店
// ============================================================
async function addStoreStaff(event) {
  const { storeId, phone, name } = event;
  if (!storeId) return { code: 400, message: '缺少 storeId', type: 'VALIDATION_ERROR' };
  if (!phone) return { code: 400, message: '请输入手机号', type: 'VALIDATION_ERROR' };

  try {
    const storeRes = await db.collection('stores').doc(storeId).get();
    if (!storeRes.data) return { code: 404, message: '门店不存在', type: 'NOT_FOUND' };

    const store = storeRes.data;
    const bossOpenid = store.bossOpenid;

    // 查找或创建员工
    const userRes = await db.collection('users')
      .where({ phoneNumber: phone })
      .limit(1)
      .get();

    let userOpenid = '';
    if (userRes.data && userRes.data.length > 0) {
      const user = userRes.data[0];
      userOpenid = user.openid || '';

      // 检查是否已是该门店员工
      const existingStaff = await db.collection('staffs')
        .where({ openid: userOpenid, ownerOpenId: bossOpenid, deleted: _.neq(true) })
        .count();
      if (existingStaff.total > 0) {
        return { code: 400, message: '该用户已是此门店员工', type: 'VALIDATION_ERROR' };
      }

      // 更新用户角色
      await db.collection('users').doc(user._id).update({
        data: {
          role: 'staff',
          ownerOpenId: bossOpenid,
          updatedAt: db.serverDate()
        }
      });
    }

    // 创建 staffs 记录
    await db.collection('staffs').add({
      data: {
        name: name || phone,
        phone,
        openid: userOpenid,
        role: 'staff',
        status: 'active',
        ownerOpenId: bossOpenid,
        ownerId: bossOpenid,
        createdBy: 'admin',
        createdAt: db.serverDate(),
        updatedAt: db.serverDate(),
        deleted: false
      }
    });

    return { code: 0, message: '员工添加成功' };
  } catch (error) {
    console.error('[adminService] addStoreStaff:', error);
    return { code: 500, message: '添加员工失败', type: 'DB_ERROR' };
  }
}

// ============================================================
// removeStoreStaff - 移除门店员工
// ============================================================
async function removeStoreStaff(event) {
  const { staffId } = event;
  if (!staffId) return { code: 400, message: '缺少 staffId', type: 'VALIDATION_ERROR' };

  try {
    const staffRes = await db.collection('staffs').doc(staffId).get();
    if (!staffRes.data) return { code: 404, message: '员工不存在', type: 'NOT_FOUND' };

    const staff = staffRes.data;

    // 软删除 staffs 记录
    await db.collection('staffs').doc(staffId).update({
      data: {
        deleted: true,
        deletedAt: db.serverDate(),
        updatedAt: db.serverDate()
      }
    });

    // 降级用户角色
    if (staff.openid) {
      await db.collection('users')
        .where({ openid: staff.openid })
        .update({
          data: {
            role: 'customer',
            ownerOpenId: null,
            updatedAt: db.serverDate()
          }
        });
    }

    return { code: 0, message: '员工已移除' };
  } catch (error) {
    console.error('[adminService] removeStoreStaff:', error);
    return { code: 500, message: '移除员工失败', type: 'DB_ERROR' };
  }
}

// ============================================================
// getStoreProducts - 获取门店商品列表
// ============================================================
async function getStoreProducts(event) {
  const { storeId, category, page = 1, pageSize = 50 } = event;
  if (!storeId) return { code: 400, message: '缺少 storeId', type: 'VALIDATION_ERROR' };

  try {
    const where = { storeId, status: _.neq('deleted') };
    if (category && category !== 'all') where.category = category;

    const totalRes = await db.collection('goods').where(where).count();
    const goodsRes = await db.collection('goods')
      .where(where)
      .orderBy('createTime', 'desc')
      .skip((page - 1) * pageSize)
      .limit(pageSize)
      .get();

    return {
      code: 0,
      data: {
        list: goodsRes.data || [],
        pagination: { page, pageSize, total: totalRes.total }
      }
    };
  } catch (error) {
    console.error('[adminService] getStoreProducts:', error);
    return { code: 500, message: '获取商品列表失败', type: 'DB_ERROR' };
  }
}

// ============================================================
// createProduct - 创建商品
// ============================================================
async function createProduct(event) {
  const { storeId, name, price, originalPrice, desc, category, cover, stock, tags, bossOpenid } = event;

  if (!storeId) return { code: 400, message: '缺少 storeId', type: 'VALIDATION_ERROR' };
  if (!name) return { code: 400, message: '请输入商品名称', type: 'VALIDATION_ERROR' };
  if (price === undefined || price === null) return { code: 400, message: '请输入价格', type: 'VALIDATION_ERROR' };

  try {
    const res = await db.collection('goods').add({
      data: {
        storeId,
        bossOpenid: bossOpenid || '',
        name,
        desc: desc || '',
        cover: cover || '',
        price: Number(price),
        originalPrice: originalPrice ? Number(originalPrice) : null,
        category: category || 'pattern',
        tags: tags || [],
        stock: stock || 0,
        sales: 0,
        status: 'online',
        createTime: db.serverDate(),
        updateTime: db.serverDate()
      }
    });

    return { code: 0, message: '商品创建成功', data: { _id: res._id } };
  } catch (error) {
    console.error('[adminService] createProduct:', error);
    return { code: 500, message: '创建商品失败', type: 'DB_ERROR' };
  }
}

// ============================================================
// updateProduct - 更新商品
// ============================================================
async function updateProduct(event) {
  const { productId, name, price, originalPrice, desc, category, cover, stock, tags, status } = event;
  if (!productId) return { code: 400, message: '缺少 productId', type: 'VALIDATION_ERROR' };

  try {
    const updateData = { updateTime: db.serverDate() };
    if (name !== undefined) updateData.name = name;
    if (price !== undefined) updateData.price = Number(price);
    if (originalPrice !== undefined) updateData.originalPrice = originalPrice ? Number(originalPrice) : null;
    if (desc !== undefined) updateData.desc = desc;
    if (category !== undefined) updateData.category = category;
    if (cover !== undefined) updateData.cover = cover;
    if (stock !== undefined) updateData.stock = Number(stock);
    if (tags !== undefined) updateData.tags = tags;
    if (status !== undefined) updateData.status = status;

    await db.collection('goods').doc(productId).update({ data: updateData });

    return { code: 0, message: '商品更新成功' };
  } catch (error) {
    console.error('[adminService] updateProduct:', error);
    return { code: 500, message: '更新商品失败', type: 'DB_ERROR' };
  }
}

// ============================================================
// deleteProduct - 删除商品（软删除）
// ============================================================
async function deleteProduct(event) {
  const { productId } = event;
  if (!productId) return { code: 400, message: '缺少 productId', type: 'VALIDATION_ERROR' };

  try {
    await db.collection('goods').doc(productId).update({
      data: { status: 'deleted', updateTime: db.serverDate() }
    });
    return { code: 0, message: '商品已删除' };
  } catch (error) {
    console.error('[adminService] deleteProduct:', error);
    return { code: 500, message: '删除商品失败', type: 'DB_ERROR' };
  }
}

// ============================================================
// getStoreOrders - 获取门店订单列表
// ============================================================
async function getStoreOrders(event) {
  const { storeId, bossOpenid, status, page = 1, pageSize = 20 } = event;

  try {
    let ownerId = bossOpenid;
    if (!ownerId && storeId) {
      const storeRes = await db.collection('stores').doc(storeId).get();
      if (!storeRes.data) return { code: 404, message: '门店不存在', type: 'NOT_FOUND' };
      ownerId = storeRes.data.bossOpenid;
    }

    const where = {};
    if (ownerId) where.ownerId = ownerId;
    if (status && status !== 'all') where.status = status;

    const totalRes = await db.collection('orders').where(where).count();
    const ordersRes = await db.collection('orders')
      .where(where)
      .orderBy('createdAt', 'desc')
      .skip((page - 1) * pageSize)
      .limit(pageSize)
      .get();

    return {
      code: 0,
      data: {
        list: ordersRes.data || [],
        pagination: { page, pageSize, total: totalRes.total }
      }
    };
  } catch (error) {
    console.error('[adminService] getStoreOrders:', error);
    return { code: 500, message: '获取订单列表失败', type: 'DB_ERROR' };
  }
}

// ============================================================
// getStoreFinancials - 门店财务统计
// ============================================================
async function getStoreFinancials(event) {
  const { storeId, bossOpenid } = event;

  try {
    let ownerId = bossOpenid;
    if (!ownerId && storeId) {
      const storeRes = await db.collection('stores').doc(storeId).get();
      if (!storeRes.data) return { code: 404, message: '门店不存在', type: 'NOT_FOUND' };
      ownerId = storeRes.data.bossOpenid;
    }

    if (!ownerId) {
      return { code: 400, message: '无法确定门店归属', type: 'VALIDATION_ERROR' };
    }

    // 各状态订单数
    const [pendingCount, completedCount, cancelledCount, allOrders] = await Promise.all([
      db.collection('orders').where({ ownerId, status: 'pending' }).count(),
      db.collection('orders').where({ ownerId, status: 'completed' }).count(),
      db.collection('orders').where({ ownerId, status: 'cancelled' }).count(),
      db.collection('orders').where({ ownerId }).get()
    ]);

    // 总营收
    let totalRevenue = 0;
    try {
      const revRes = await db.collection('orders')
        .aggregate()
        .match({ ownerId, status: 'completed' })
        .group({ _id: null, total: $.sum('$totalAmount') })
        .end();
      if (revRes.list && revRes.list.length > 0) totalRevenue = revRes.list[0].total || 0;
    } catch (e) { /* ignore */ }

    const orders = allOrders.data || [];
    const totalOrders = orders.length;

    // 今日营收
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    let todayRevenue = 0;
    orders.forEach(o => {
      if (o.createdAt && new Date(o.createdAt) >= today && o.status === 'completed') {
        todayRevenue += o.totalAmount || 0;
      }
    });

    return {
      code: 0,
      data: {
        totalOrders,
        totalRevenue,
        todayRevenue,
        pendingOrders: pendingCount.total,
        completedOrders: completedCount.total,
        cancelledOrders: cancelledCount.total
      }
    };
  } catch (error) {
    console.error('[adminService] getStoreFinancials:', error);
    return { code: 500, message: '获取财务数据失败', type: 'DB_ERROR' };
  }
}

// ============================================================
// getAllOrders - 全局订单列表
// ============================================================
async function getAllOrders(event) {
  const { status, page = 1, pageSize = 20 } = event;

  try {
    const where = {};
    if (status && status !== 'all') where.status = status;

    const totalRes = await db.collection('orders').where(where).count();
    const ordersRes = await db.collection('orders')
      .where(where)
      .orderBy('createdAt', 'desc')
      .skip((page - 1) * pageSize)
      .limit(pageSize)
      .get();

    return {
      code: 0,
      data: {
        list: ordersRes.data || [],
        pagination: { page, pageSize, total: totalRes.total }
      }
    };
  } catch (error) {
    console.error('[adminService] getAllOrders:', error);
    return { code: 500, message: '获取订单列表失败', type: 'DB_ERROR' };
  }
}

// ============================================================
// getCities - 获取所有有门店的城市列表
// ============================================================
async function getCities(event) {
  try {
    const storesRes = await db.collection('stores').where({ status: 'active' }).get();
    const citySet = new Set();
    (storesRes.data || []).forEach(s => { if (s.city) citySet.add(s.city); });
    return { code: 0, data: Array.from(citySet).sort() };
  } catch (error) {
    console.error('[adminService] getCities:', error);
    return { code: 500, message: '获取城市列表失败', type: 'DB_ERROR' };
  }
}

// ============================================================
// 入口
// ============================================================
exports.main = async (event, context) => {
  const { action } = event;

  try {
    switch (action) {
      case 'getDashboard':
        return await getDashboard(event);
      case 'getStores':
        return await getStores(event);
      case 'getStoreDetail':
        return await getStoreDetail(event);
      case 'createStore':
        return await createStore(event);
      case 'updateStore':
        return await updateStore(event);
      case 'deleteStore':
        return await deleteStore(event);
      case 'getStoreStaff':
        return await getStoreStaff(event);
      case 'addStoreStaff':
        return await addStoreStaff(event);
      case 'removeStoreStaff':
        return await removeStoreStaff(event);
      case 'getStoreProducts':
        return await getStoreProducts(event);
      case 'createProduct':
        return await createProduct(event);
      case 'updateProduct':
        return await updateProduct(event);
      case 'deleteProduct':
        return await deleteProduct(event);
      case 'getStoreOrders':
        return await getStoreOrders(event);
      case 'getStoreFinancials':
        return await getStoreFinancials(event);
      case 'getAllOrders':
        return await getAllOrders(event);
      case 'getCities':
        return await getCities(event);
      default:
        return { code: 404, message: `未知操作: ${action}` };
    }
  } catch (error) {
    console.error('[adminService] 未捕获异常:', error);
    return { code: 500, message: error.message || '服务器内部错误', type: 'SERVER_ERROR' };
  }
};
