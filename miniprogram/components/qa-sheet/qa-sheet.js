const api = require('../../utils/api');

const QUICK_QUESTIONS = [
    '今天的食材可以做红烧羊肉吗？',
    '冰箱里现有的食材能做什么菜？',
    '哪种食材快用完了，需要补货？',
    '鸡肉怎么做好吃？'
];

Component({
    properties: {
        show: {
            type: Boolean,
            value: false,
            observer: function (value) {
                if (value) this.refresh();
            }
        },
        context: {
            type: String,
            value: ''
        }
    },

    data: {
        quickQuestions: QUICK_QUESTIONS,
        question: '',
        answer: '',
        asking: false,
        items: []
    },

    methods: {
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

        buildDemoAnswer(question) {
            const items = this.data.items || [];
            const q = String(question || '');

            const matched = items.filter(function (item) {
                return item.name && q.indexOf(item.name) >= 0;
            });
            const byCategory = items.filter(function (item) {
                return item.category && q.indexOf(item.category) >= 0;
            });
            const hits = matched.length ? matched : byCategory;

            if (!items.length) {
                return '暂时没读到库存数据，先去「补给官」添加些食材，再来问我吧。';
            }

            if (hits.length) {
                const list = hits.map(function (item) {
                    return item.name + (item.quantity ? '（剩 ' + item.quantity + '）' : '');
                }).join('、');
                return '可以试试。当前库存里有 ' + list + '。' +
                    '做法上，肉类先焯水去腥，再按口味红烧或清炒都合适；' +
                    '具体步骤可以在「掌谱人」的菜谱知识库里查到。';
            }

            const names = items.slice(0, 6).map(function (item) { return item.name; }).join('、');
            return '我看了下，当前库存有 ' + names + ' 等 ' + items.length + ' 种食材。' +
                '你可以问我「今天的食材能做什么菜」，或者点上面的示例问题试试。';
        },

        ask() {
            const question = String(this.data.question || '').trim();
            if (!question) {
                wx.showToast({ title: '先写一个问题吧', icon: 'none' });
                return;
            }
            this.setData({ asking: true, answer: '' });
            const self = this;
            setTimeout(function () {
                self.setData({
                    asking: false,
                    answer: self.buildDemoAnswer(question)
                });
            }, 320);
        }
    }
});
