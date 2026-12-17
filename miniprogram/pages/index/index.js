const store = require('../../utils/ingredient-store');

Page({
    data: {
        roles: [
            {
                key: 'recipe',
                name: '掌谱人',
                origin: '菜品知识库',
                short: '谱',
                theme: 'purple',
                desc: '维护菜品知识库，按肉类目录录入或解析菜品，确认后入库。',
                path: '/pages/recipe/recipe'
            },
            {
                key: 'supplier',
                name: '补给官',
                origin: '采购',
                short: '补',
                theme: 'orange',
                desc: '录入新食材、上传采购清单，补齐库存和知识库。',
                path: '/pages/supplier/supplier'
            },
            {
                key: 'chef',
                name: '掌勺人',
                origin: '厨师',
                short: '烹',
                theme: 'green',
                desc: '看看还剩什么，点一下就向食材知识库提问。',
                path: '/pages/chef/chef'
            },
            {
                key: 'eater',
                name: '干饭人',
                origin: '吃货',
                short: '品',
                theme: 'blue',
                desc: '吃了就更新，随手改数量或清理食材。',
                path: '/pages/eater/eater'
            }
        ],
        stats: { total: 0, low: 0, expiring: 0 }
    },

    onShow() {
        this.refresh();
    },

    refresh() {
        const result = store.list();
        const items = result.data || [];
        let low = 0;
        let expiring = 0;
        items.forEach(function (item) {
            if (item.quantity <= 2) low += 1;
            if (item.expiringSoon) expiring += 1;
        });
        this.setData({
            stats: { total: items.length, low: low, expiring: expiring }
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
    }
});
