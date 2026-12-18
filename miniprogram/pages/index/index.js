const api = require('../../utils/api');
const { CATEGORIES } = require('../../utils/utils');

Page({
    data: {
        roles: [
            {
                key: 'recipe',
                name: '掌谱人',
                origin: '今天想吃啥？',
                short: '谱',
                theme: 'purple',
                desc: '菜谱我来记 —— 添加菜品信息',
                path: '/pages/recipe/recipe'
            },
            {
                key: 'supplier',
                name: '补给官',
                origin: '加菜啦加菜啦',
                short: '补',
                theme: 'orange',
                desc: '新买的食材清单传上来，库存更新啦',
                path: '/pages/supplier/supplier'
            },
            {
                key: 'chef',
                name: '掌勺人',
                origin: '开火咯！',
                short: '烹',
                theme: 'green',
                desc: '看看冰箱还剩啥，点一下就问知识库',
                path: '/pages/chef/chef'
            }
        ],
        stats: [],
        showQA: false
    },

    onShow() {
        this.refresh();
    },

    refresh() {
        const self = this;
        api.getFoodItem().then(function (result) {
            const raw = Array.isArray(result) ? result : (result && Array.isArray(result.data) ? result.data : []);
            const counts = {};
            (raw || []).forEach(function (item) {
                const category = item.ingredient_category || item.category || '';
                counts[category] = (counts[category] || 0) + 1;
            });
            self.setData({
                stats: CATEGORIES.map(function (name) {
                    return { name: name, count: counts[name] || 0 };
                })
            });
        }).catch(function (err) {
            console.error('[index] 获取今日库存失败', err);
            self.setData({
                stats: CATEGORIES.map(function (name) {
                    return { name: name, count: 0 };
                })
            });
        });
    },

    goRole(event) {
        const path = event.currentTarget.dataset.path;
        if (!path) return;
        wx.navigateTo({
            url: path,
            fail: function () {
                wx.showToast({ title: '页面暂未开放', icon: 'none' });
            }
        });
    },

    goQA() {
        this.setData({ showQA: true });
    },

    closeQA() {
        this.setData({ showQA: false });
    }
});
