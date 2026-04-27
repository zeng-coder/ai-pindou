const cloud = require('wx-server-sdk');
const { BaseService } = require('../baseService/index');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

class OrderService extends BaseService {
  constructor(event, context) {
    super(event, context);
  }

  async main() {
    const { action } = this.event;

    try {
      switch (action) {
        case 'create':
          return await this.createOrder();
        case 'list':
          return await this.getOrderList();
        case 'detail':
          return await this.getOrderDetail();
        case 'updateStatus':
          return await this.updateOrderStatus();
        case 'cancel':
          return await this.cancelOrder();
        default:
          return { code: 404, message: `未知操作: ${action}` };
      }
    } catch (error) {
      return this._handleError(error);
    }
  }

  async createOrder() {
    const { customerOpenId, items, totalAmount, patternId } = this.event;

    this.validateRequired(this.event, ['items', 'totalAmount']);

    return await this.create('orders', {
      customerOpenId: customerOpenId || this.openId,
      status: 'pending',
      items,
      totalAmount,
      patternId,
    });
  }

  async getOrderList() {
    return await this.query('orders', {}, {
      page: this.event.page || 1,
      pageSize: this.event.pageSize || 20,
      orderBy: 'createdAt',
      sort: 'desc',
    });
  }

  async getOrderDetail() {
    const { _id } = this.event;
    this.validateRequired({ _id }, ['_id']);
    return await this.getOne('orders', { _id });
  }

  async updateOrderStatus() {
    const { _id, status } = this.event;
    this.validateRequired(this.event, ['_id', 'status']);

    this.requirePermission(['owner', 'staff']);

    return await this.update('orders', _id, { status });
  }

  async cancelOrder() {
    const { _id } = this.event;
    this.validateRequired({ _id }, ['_id']);

    return await this.update('orders', _id, { status: 'cancelled' });
  }
}

exports.main = async (event, context) => {
  const service = new OrderService(event, context);
  return await service.main();
};
