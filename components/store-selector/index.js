const app = getApp();

Component({
  properties: {
    visible: {
      type: Boolean,
      value: false,
      observer: function(newVal) {
        if (newVal) {
          this.show();
        }
      }
    },
    currentStoreId: {
      type: String,
      value: ''
    }
  },

  data: {
    stores: [],
    cities: [],
    selectedCity: '',
    loading: false,
    mode: 'gps',        // 'gps' | 'city'
    locationText: ''
  },

  lifetimes: {
    attached() {}
  },

  methods: {
    // ===== 打开面板：GPS 优先 =====
    show() {
      if (this.data.stores.length > 0) return;
      this.setData({ loading: true, stores: [], mode: 'gps', selectedCity: '' });

      wx.getLocation({
        type: 'gcj02',
        success: (res) => {
          const location = { latitude: res.latitude, longitude: res.longitude };
          this.loadNearbyStores(location);
        },
        fail: () => {
          // GPS 失败 → 城市选择
          this.switchToCityMode();
        }
      });
    },

    // ===== GPS 附近门店 =====
    loadNearbyStores(location) {
      const db = wx.cloud.database();
      const _ = db.command;

      db.collection('stores').where({
        status: 'active',
        location: _.geoNear({
          geometry: { type: 'Point', coordinates: [location.longitude, location.latitude] },
          maxDistance: 50000,
          minDistance: 0
        })
      }).get().then(res => {
        if (res.data.length === 0) {
          // 附近无门店 → 城市选择
          this.switchToCityMode();
          return;
        }
        const stores = this.processStores(res.data);
        this.setData({ stores, loading: false, mode: 'gps', locationText: '附近' });
      }).catch(() => {
        this.switchToCityMode();
      });
    },

    // ===== 切换到城市选择模式 =====
    switchToCityMode() {
      this.setData({ mode: 'city', loading: true, stores: [] });
      this.loadCities();
    },

    // ===== 加载可用城市列表 =====
    loadCities() {
      const db = wx.cloud.database();
      db.collection('stores').where({ status: 'active' }).get()
        .then(res => {
          console.log('[store-selector] stores count:', res.data.length);
          const citySet = new Set();
          res.data.forEach(item => {
            if (item.city) citySet.add(item.city);
          });
          const cities = Array.from(citySet).sort();
          console.log('[store-selector] cities:', cities);
          this.setData({ cities });

          if (cities.length === 1) {
            // 只有一个城市，直接加载
            this.loadStoresByCity(cities[0]);
          } else if (cities.length > 1) {
            // 多个城市，让用户选
            this.setData({ loading: false });
          } else {
            // 无城市数据，兜底
            this.setData({ cities: ['北京', '仙桃'], loading: false });
          }
        })
        .catch(err => {
          console.error('[store-selector] 加载城市失败:', err);
          this.setData({ cities: ['北京', '仙桃'], loading: false });
        });
    },

    // ===== 用户选择城市 =====
    onSelectCity(e) {
      const city = e.currentTarget.dataset.city;
      if (city === this.data.selectedCity) return;
      this.loadStoresByCity(city);
    },

    // ===== 按城市加载门店 =====
    loadStoresByCity(city) {
      if (!city) return;
      this.setData({ loading: true, selectedCity: city });

      const db = wx.cloud.database();
      db.collection('stores').where({ status: 'active', city: city }).get()
        .then(res => {
          const stores = this.processStores(res.data);
          this.setData({ stores, loading: false });
        })
        .catch(() => {
          this.setData({ stores: [], loading: false });
        });
    },

    // ===== 门店数据处理 =====
    processStores(list) {
      return list.map(s => ({
        ...s,
        distanceText: '',
        avatarLetter: (s.name || '店').charAt(0)
      }));
    },

    // ===== 重新尝试 GPS =====
    onRetryGps() {
      wx.getLocation({
        type: 'gcj02',
        success: (res) => {
          this.loadNearbyStores({ latitude: res.latitude, longitude: res.longitude });
        },
        fail: () => {
          wx.showToast({ title: '定位失败，请手动选择城市', icon: 'none' });
        }
      });
    },

    // ===== 事件 =====
    onSelectStore(e) {
      const store = e.currentTarget.dataset.store;
      this.triggerEvent('select', { store });
      this.onClose();
    },

    onClose() {
      this.triggerEvent('close');
    },

    onPreventBubble() {}
  }
});
