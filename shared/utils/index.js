/**
 * 日志工具类
 */
class Logger {
  static debug(...args) {
    if (process.env.NODE_ENV === 'development') {
      console.debug('[DEBUG]', new Date().toISOString(), ...args);
    }
  }

  static info(...args) {
    console.info('[INFO]', new Date().toISOString(), ...args);
  }

  static warn(...args) {
    console.warn('[WARN]', new Date().toISOString(), ...args);
  }

  static error(...args) {
    console.error('[ERROR]', new Date().toISOString(), ...args);
  }
}

/**
 * 格式化日期
 * @param {Date|string|number} date
 * @param {string} format
 */
function formatDate(date, format = 'YYYY-MM-DD HH:mm:ss') {
  const d = new Date(date);
  
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hours = String(d.getHours()).padStart(2, '0');
  const minutes = String(d.getMinutes()).padStart(2, '0');
  const seconds = String(d.getSeconds()).padStart(2, '0');
  
  return format
    .replace('YYYY', year)
    .replace('MM', month)
    .replace('DD', day)
    .replace('HH', hours)
    .replace('mm', minutes)
    .replace('ss', seconds);
}

/**
 * 深拷贝
 * @param {any} obj
 */
function deepClone(obj) {
  if (obj === null || typeof obj !== 'object') {
    return obj;
  }

  if (Array.isArray(obj)) {
    return obj.map(item => deepClone(item));
  }

  const cloned = {};
  for (const key in obj) {
    if (obj.hasOwnProperty(key)) {
      cloned[key] = deepClone(obj[key]);
    }
  }
  return cloned;
}

/**
 * 生成唯一ID
 * @param {string} prefix
 */
function generateId(prefix = '') {
  return `${prefix}${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * 防抖函数
 * @param {Function} fn
 * @param {number} delay
 */
function debounce(fn, delay = 300) {
  let timer = null;
  return function (...args) {
    if (timer) {
      clearTimeout(timer);
    }
    timer = setTimeout(() => {
      fn.apply(this, args);
    }, delay);
  };
}

/**
 * 节流函数
 * @param {Function} fn
 * @param {number} delay
 */
function throttle(fn, delay = 300) {
  let lastTime = 0;
  return function (...args) {
    const now = Date.now();
    if (now - lastTime >= delay) {
      lastTime = now;
      fn.apply(this, args);
    }
  };
}

/**
 * 验证手机号
 * @param {string} phone
 */
function validatePhone(phone) {
  return /^1[3-9]\d{9}$/.test(phone);
}

/**
 * 验证邮箱
 * @param {string} email
 */
function validateEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

/**
 * 格式化金额（分转元）
 * @param {number} cents
 * @param {number} decimals
 */
function formatMoney(cents, decimals = 2) {
  return (cents / 100).toFixed(decimals);
}

/**
 * 金额转分
 * @param {number} yuan
 */
function yuanToFen(yuan) {
  return Math.round(yuan * 100);
}

module.exports = {
  Logger,
  formatDate,
  deepClone,
  generateId,
  debounce,
  throttle,
  validatePhone,
  validateEmail,
  formatMoney,
  yuanToFen,
};
