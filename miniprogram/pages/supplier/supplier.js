const store = require('../../utils/ingredient-store');

function pad(value) {
    return value < 10 ? '0' + value : String(value);
}

function formatDate(date) {
    return date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate());
}

Page({
    data: {
        items: [],
        panel: 'none',
        units: store.UNITS,
        storages: store.STORAGE_OPTIONS,
        categories: store.CATEGORIES,
        form: {
            name: '',
            quantity: '1',
            unitIndex: 0,
            storageIndex: 0,
            categoryIndex: 0,
            expireAt: '',
            note: '',
            knowledgeEnabled: true
        }
    },

    onShow() {
        this.refresh();
    },

    refresh() {
        const result = store.list();
        this.setData({ items: result.data || [] });
    },

    openPanel(event) {
        const panel = event.currentTarget.dataset.panel;
        this.setData({ panel: this.data.panel === panel ? 'none' : panel });
    },

    onInput(event) {
        const field = event.currentTarget.dataset.field;
        this.setData({ ['form.' + field]: event.detail.value });
    },

    onPickerChange(event) {
        const field = event.currentTarget.dataset.field;
        this.setData({ ['form.' + field + 'Index']: Number(event.detail.value) });
    },

    onDateChange(event) {
        this.setData({ 'form.expireAt': event.detail.value });
    },

    onSwitchChange(event) {
        this.setData({ 'form.knowledgeEnabled': event.detail.value });
    },

    fillSample() {
        const nextWeek = new Date(Date.now() + 7 * 86400000);
        this.setData({
            panel: 'form',
            form: {
                name: '菠菜',
                quantity: '1',
                unitIndex: 2,
                storageIndex: 0,
                categoryIndex: 0,
                expireAt: formatDate(nextWeek),
                note: '周末做蒜蓉菠菜',
                knowledgeEnabled: true
            }
        });
        wx.showToast({ title: '示例已填入', icon: 'none' });
    },

    submit() {
        const form = this.data.form;
        const name = String(form.name || '').trim();
        if (!name) {
            wx.showToast({ title: '请填写食材名称', icon: 'none' });
            return;
        }
        const result = store.create({
            name: name,
            quantity: form.quantity,
            unit: this.data.units[form.unitIndex],
            storage: this.data.storages[form.storageIndex],
            category: this.data.categories[form.categoryIndex],
            expireAt: form.expireAt,
            note: form.note,
            knowledgeEnabled: form.knowledgeEnabled
        });
        if (result.error) {
            wx.showToast({ title: '保存失败，请检查数量', icon: 'none' });
            return;
        }
        this.setData({
            panel: 'none',
            form: {
                name: '',
                quantity: '1',
                unitIndex: 0,
                storageIndex: 0,
                categoryIndex: 0,
                expireAt: '',
                note: '',
                knowledgeEnabled: true
            }
        });
        wx.showToast({ title: '已加入库存', icon: 'success' });
        this.refresh();
    },

    chooseFile() {
        const self = this;
        wx.chooseMessageFile({
            count: 1,
            type: 'file',
            extension: ['txt', 'csv'],
            success(res) {
                const file = res.tempFiles[0];
                wx.getFileSystemManager().readFile({
                    filePath: file.path,
                    encoding: 'utf8',
                    success(readRes) {
                        self.importText(readRes.data);
                    },
                    fail() {
                        wx.showToast({ title: '文件读取失败', icon: 'none' });
                    }
                });
            },
            fail() {
                wx.showToast({ title: '未选择文件，可手动录入', icon: 'none' });
            }
        });
    },

    importDemo() {
        this.importText('名称,数量,单位,储存方式\n胡萝卜,3,根,冷藏\n土豆,2,斤,阴凉处\n面条,1,袋,常温');
    },

    importText(text) {
        const lines = String(text || '').split(/\r?\n/).map(function (line) {
            return line.trim();
        }).filter(function (line) {
            return line.length > 0;
        });
        if (lines.length && lines[0].indexOf('名称') >= 0) lines.shift();
        const rows = lines.map(function (line) {
            const parts = line.split(/[,，\t]/).map(function (part) { return part.trim(); });
            return {
                name: parts[0],
                quantity: parts[1] || '1',
                unit: parts[2] || '份',
                storage: parts[3] || '冷藏',
                note: '由清单导入'
            };
        });
        const result = store.createBatch(rows);
        if (result.error || !result.data.length) {
            wx.showToast({ title: '未识别到有效食材', icon: 'none' });
            return;
        }
        wx.showToast({ title: '已导入 ' + result.data.length + ' 项', icon: 'success' });
        this.refresh();
    }
});
