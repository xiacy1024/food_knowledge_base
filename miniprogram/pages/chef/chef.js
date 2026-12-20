const store = require('../../utils/ingredient-store');
const api = require('../../utils/api');
const { CATEGORIES, FOOD_TYPES } = require('../../utils/utils');

Page({
    data: {
      categories: CATEGORIES,
      activeCategory: '鸡肉',
      itemTypes: FOOD_TYPES.map(function (name) { return { name: name, checked: true }; }),
      selectedTypes: FOOD_TYPES.slice(),
        items: [],
        visibleItems: [],
        kbDetail: null,
        quickQuestions: ['怎么做才好吃？', '能保存多久？', '适合搭配什么？'],
        selected: null,
        showModal: false,
        question: '',
        answer: '',
        asking: false,
        showQA: false,
        qaContext: '',
        currentId:0
    },

    onLoad() {
        console.log('[chef][诊断] onLoad 触发');
        this.refresh();
        this._loaded = true;
    },

    onShow() {
        // 首次打开由 onLoad 加载，跳过一次避免重复请求；之后切回页面再刷新
        if (this._loaded) {
            this._loaded = false;
            return;
        }
        this.refresh();
    },

    refresh() {
        const self = this;
        console.log('[chef][诊断] 准备调用 api.getFoodItem');
        api.getFoodItem().then(function (result) {
            const raw = Array.isArray(result) ? result : (result && Array.isArray(result.data) ? result.data : []);
            console.log('[chef][诊断] 请求返回，条数=', (raw || []).length);
            const items = (raw || []).map(function (item) {
                return {
                    id: item.id,
                    name: item.name || '',
                    ingredient_category: item.ingredient_category || '',
                    item_type: item.item_type || '',
                    quantity: item.quantity || '',
                    knowledge_id: item.knowledge_id || ''
                };
            });
            self.setData({ items: items }, self.applyFilter);
        }).catch(function (err) {
            console.error('[chef][诊断] 请求失败', err);
            wx.showToast({ title: '接口请求失败', icon: 'none' });
            self.setData({ items: [] }, self.applyFilter);
        });
    },

    applyFilter() {
        const activeCategory = this.data.activeCategory;
        const selectedTypes = this.data.selectedTypes || [];
        const items = this.data.items.filter(function (item) {
            const matchCategory = item.ingredient_category === activeCategory;
            const matchType = selectedTypes.length === 0 || selectedTypes.indexOf(item.item_type) >= 0;
            return matchCategory && matchType;
        });
        this.setData({ visibleItems: items });
    },

    /*
    refresh() {
      const result = menuStore.listByCategory(this.data.activeCategory);
      this.setData({ dishes: result.data || [] });
  },*/

  switchCategory(event) {
      this.setData({ activeCategory: event.currentTarget.dataset.category }, this.applyFilter);
  },

  onTypeChange(event) {
      const values = event.detail.value || [];
      const itemTypes = this.data.itemTypes.map(function (option) {
          return { name: option.name, checked: values.indexOf(option.name) >= 0 };
      });
      this.setData({ itemTypes: itemTypes, selectedTypes: values }, this.applyFilter);
  },

  openKnowledge(event) {
      const knowledgeId = event.currentTarget.dataset.knowledgeId;
      if (!knowledgeId) {
          wx.showToast({ title: '该食材暂无对应知识库', icon: 'none' });
          return;
      }
      const self = this;
      api.getFoodItemKnowledge(knowledgeId).then(function (result) {
          const raw = Array.isArray(result) ? result : (result && Array.isArray(result.data) ? result.data : []);
          const detail = raw && raw.length ? raw[0] : null;
          if (!detail) {
              wx.showToast({ title: '暂无知识库信息', icon: 'none' });
              return;
          }
          self.setData({
              kbDetail: {
                  name: detail.name || '',
                  ingredient_category: detail.ingredient_category || '',
                  item_type: detail.item_type || '',
                  quantity: detail.quantity || '',
                  ingredient_feature: detail.ingredient_feature || '',
                  description: detail.description || '',
                  recommended_recipe: detail.recommended_recipe || ''
              }
          });
      }).catch(function (err) {
          console.error('[chef] 加载知识库详情失败', err);
          wx.showToast({ title: '知识库加载失败', icon: 'none' });
      });
  },

  closeKnowledgeDetail() {
      this.setData({ kbDetail: null });
  },

    openAsk(event) {
        const result = store.get(event.currentTarget.dataset.id);
        if (result.error) {
            wx.showToast({ title: '食材不存在', icon: 'none' });
            return;
        }
        this.setData({
            selected: result.data,
            showModal: true,
            question: '',
            answer: '',
            asking: false
        });
    },

    closeAsk() {
        this.setData({ showModal: false, asking: false });
    },

    noop() {},

    onQuestionInput(event) {
        this.setData({ question: event.detail.value });
    },

    useQuick(event) {
        this.setData({ question: event.currentTarget.dataset.question });
    },

    ask() {
        const question = String(this.data.question || '').trim();
        if (!question) {
            wx.showToast({ title: '先写一个问题吧', icon: 'none' });
            return;
        }
        if (!this.data.selected) return;
        this.setData({ asking: true, answer: '' });
        const self = this;
        api.ask(this.data.selected, question).then(function (result) {
            if (result.error || !result.data) {
                self.setData({ asking: false, answer: '知识库暂时没有返回内容，请稍后再试。' });
                return;
            }
            self.setData({ asking: false, answer: result.data.answer });
        });
    },

    askFood(event) {
        const id = event.currentTarget.dataset.id || 0;
        this.setData({ qaContext: '', showQA: true, currentId: id  });
    },

    goQA() {
        const name = this.data.kbDetail && this.data.kbDetail.name;
        this.setData({ qaContext: name || '', showQA: true });
    },

    closeQA() {
        this.setData({ showQA: false });
    }
});
