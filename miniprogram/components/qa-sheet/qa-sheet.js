const api = require('../../utils/api');

const QUICK_INDEX_QUESTIONS = [
    '今天的食材可以做红烧羊肉吗？',
    '冰箱里现有的食材能做什么菜？',
    '鸡肉怎么做好吃？'
];
const QUICK_RECIPE_QUESTIONS = [
  '现有的食材可以做这个菜吗？'
];
const QUICK_FOOD_QUESTIONS = [
  '这个食材怎么做好吃？'
];

const QUICK_QUESTIONS_BY_PAGE = {
    '首页': QUICK_INDEX_QUESTIONS,
    '菜谱页': QUICK_RECIPE_QUESTIONS,
    '食材页': QUICK_FOOD_QUESTIONS
};

function questionsForPage(page) {
    return QUICK_QUESTIONS_BY_PAGE[page] || QUICK_INDEX_QUESTIONS;
}

Component({
    properties: {
        show: {
            type: Boolean,
            value: false,
            observer: function (value) {
                if (value) {
                    this.updateQuickQuestions();
                    this.refresh();
                }
            }
        },
        context: {
            type: String,
            value: ''
        },
        page: {
            type: String,
            value: '',
            observer: function () {
                this.updateQuickQuestions();
            }
        },
        currentId: { type: Number, value: 0 },
        currentFoodCategory: { type: String, value: '' }
    },

    data: {
        quickQuestions: QUICK_INDEX_QUESTIONS,
        question: '',
        answer: '',
        asking: false,
        items: []
    },

    lifetimes: {
        attached() {
            this.updateQuickQuestions();
        }
    },

    methods: {
        updateQuickQuestions() {
            this.setData({ quickQuestions: questionsForPage(this.data.page) });
        },

        refresh() {
            const self = this;
            api.getFoodItem().then(function (result) {
                const raw = Array.isArray(result) ? result : (result && Array.isArray(result.data) ? result.data : []);
                self.setData({ items: (raw || []).map(function (item) {
                    return {
                        name: item.name || '',
                        category: item.ingredient_category || item.category || '',
                        quantity: item.quantity || ''
                    };
                }) });
            }).catch(function (err) {
                console.error('[qa-sheet] 获取库存失败', err);
                self.setData({ items: [] });
            });
        },

        close() {
            this.setData({ question: '', answer: '', asking: false });
            this.triggerEvent('close');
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
            this.setData({ asking: true, answer: '' });
            const self = this;
            console.log(question, self.data.page, self.data.currentId, self.data.currentFoodCategory)
            setTimeout(function () {
              api.smartAnswer(question, self.data.page, self.data.currentId, self.data.currentFoodCategory)
              .then(function(res){
                self.setData({ asking: false, answer: res
              });})
              .catch(function (err) {
                self.setData({ asking: false, answer: '请求出错，请稍后重试' });
            });
            }, 320);
        }
    }
});
