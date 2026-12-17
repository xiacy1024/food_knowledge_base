const store = require('../../utils/ingredient-store');

Page({
    data: {
        items: [],
        editing: null,
        editValue: '',
        showEdit: false
    },

    onShow() {
        this.refresh();
    },

    refresh() {
        const result = store.list();
        this.setData({ items: result.data || [] });
    },

    adjust(event) {
        const id = event.currentTarget.dataset.id;
        const delta = Number(event.currentTarget.dataset.delta);
        const current = this.data.items.find(function (item) { return item.id === id; });
        if (!current) return;
        const next = Math.max(0, current.quantity + delta);
        const result = store.update(id, { quantity: next });
        if (result.error) {
            wx.showToast({ title: '更新失败', icon: 'none' });
            return;
        }
        this.refresh();
    },

    openEdit(event) {
        const id = event.currentTarget.dataset.id;
        const current = this.data.items.find(function (item) { return item.id === id; });
        if (!current) return;
        this.setData({
            editing: current,
            editValue: String(current.quantity),
            showEdit: true
        });
    },

    closeEdit() {
        this.setData({ showEdit: false, editing: null });
    },

    noop() {},

    onEditInput(event) {
        this.setData({ editValue: event.detail.value });
    },

    saveEdit() {
        if (!this.data.editing) return;
        const quantity = Number(this.data.editValue);
        if (isNaN(quantity) || quantity < 0) {
            wx.showToast({ title: '请输入有效数量', icon: 'none' });
            return;
        }
        const result = store.update(this.data.editing.id, { quantity: quantity });
        if (result.error) {
            wx.showToast({ title: '更新失败', icon: 'none' });
            return;
        }
        this.closeEdit();
        wx.showToast({ title: '数量已更新', icon: 'success' });
        this.refresh();
    },

    remove(event) {
        const id = event.currentTarget.dataset.id;
        const self = this;
        wx.showModal({
            title: '确认清理？',
            content: '删除后这项食材会从库存和知识库列表中移除。',
            confirmColor: '#c04532',
            success(res) {
                if (!res.confirm) return;
                const result = store.remove(id);
                if (result.error) {
                    wx.showToast({ title: '删除失败', icon: 'none' });
                    return;
                }
                wx.showToast({ title: '已清理', icon: 'success' });
                self.refresh();
            }
        });
    },

    resetDemo() {
        const self = this;
        wx.showModal({
            title: '恢复演示数据？',
            content: '当前库存会被初始的 8 项 Mock 食材覆盖。',
            success(res) {
                if (!res.confirm) return;
                store.resetDemo();
                self.refresh();
                wx.showToast({ title: '已恢复演示数据', icon: 'success' });
            }
        });
    }
});
