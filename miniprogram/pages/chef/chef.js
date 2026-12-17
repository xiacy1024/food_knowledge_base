const store = require('../../utils/ingredient-store');
const knowledgeApi = require('../../utils/knowledge-api');
const recipeApi = require('../../utils/recipe-api');

Page({
    data: {
      categories: recipeApi.CATEGORIES,
      activeCategory: '鸡肉',
        items: [],
        quickQuestions: ['怎么做才好吃？', '能保存多久？', '适合搭配什么？'],
        selected: null,
        showModal: false,
        question: '',
        answer: '',
        asking: false
    },

    onShow() {
        this.refresh();
    },

    refresh() {
        const result = store.list();
        const items = (result.data || []).filter(function (item) {
            return item.quantity > 0;
        });
        this.setData({ items: items });
    },

    /*
    refresh() {
      const result = menuStore.listByCategory(this.data.activeCategory);
      this.setData({ dishes: result.data || [] });
  },*/

  switchCategory(event) {
      this.setData({ activeCategory: event.currentTarget.dataset.category }, this.refresh);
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
        knowledgeApi.ask(this.data.selected, question).then(function (result) {
            if (result.error || !result.data) {
                self.setData({ asking: false, answer: '知识库暂时没有返回内容，请稍后再试。' });
                return;
            }
            self.setData({ asking: false, answer: result.data.answer });
        });
    }
});
