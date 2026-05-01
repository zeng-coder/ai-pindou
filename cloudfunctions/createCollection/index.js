/**
 * createCollectionViaApi - 通过腾讯云 API 创建 CloudBase NoSQL 集合
 * 使用 wx-server-sdk 底层可用的方式来创建集合
 */
const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();

// 使用 database().serverDate 等服务端能力
exports.main = async (event, context) => {
  const { name } = event;
  if (!name) {
    return { code: 400, message: '缺少集合名称参数 name' };
  }

  // 方法1：直接尝试 insertOne（触发自动创建）
  try {
    const result = await db.collection(name).add({
      data: {
        _init: true,
        _createdAt: db.serverDate(),
      },
    });
    // 插入成功，删除测试记录
    if (result.ids && result.ids.length > 0) {
      await db.collection(name).doc(result.ids[0]).remove();
    }
    return { code: 0, message: '集合创建成功', name, method: 'insert' };
  } catch (err) {
    const msg = err.message || String(err);
    if (msg.includes('not exists') || msg.includes('502005')) {
      // 方法2：尝试 countDocuments 来触发集合元数据加载
      try {
        await db.collection(name).count();
        return { code: 0, message: '集合已存在或元数据已加载', name, method: 'count' };
      } catch (err2) {
        return { code: 500, message: `insert失败: ${msg}; count也失败: ${err2.message || String(err2)}`, name };
      }
    }
    return { code: 500, message: msg, name };
  }
};
