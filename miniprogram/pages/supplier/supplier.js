const api = require('../../utils/api');
const utils = require('../../utils/utils');

const CATEGORIES = utils.CATEGORIES;
const FOOD_TYPES = utils.FOOD_TYPES;

function trim(value) {
    return String(value === undefined || value === null ? '' : value).trim();
}

function optionIndex(options, value) {
    const idx = options.indexOf(trim(value));
    return idx >= 0 ? idx : Math.max(options.length - 1, 0);
}

function toFoodType(value) {
    const text = trim(value);
    if (/^\d+$/.test(text)) {
        const n = Number(text);
        if (n >= 1 && n < FOOD_TYPES.length) return FOOD_TYPES[n - 1];
        if (n === 0) return FOOD_TYPES[0];
    }
    if (text === '食材' || text === '原材料') return FOOD_TYPES[0];
    return FOOD_TYPES.indexOf(text) >= 0 ? text : '';
}

function blankKnowledge() {
    return {
        name: '',
        ingredient_category: CATEGORIES[0],
        ingredient_categoryIndex: 0,
        item_type: FOOD_TYPES[0],
        item_typeIndex: 0,
        ingredient_feature: '',
        quantity: '',
        description: '',
        recommended_recipe: ''
    };
}

function normalizeKnowledge(raw) {
    const base = blankKnowledge();
    if (!raw || typeof raw !== 'object') return base;
    ['id', 'name', 'ingredient_category', 'ingredient_feature', 'quantity', 'description', 'recommended_recipe'].forEach(function (key) {
        if (raw[key] !== undefined && raw[key] !== null) base[key] = raw[key];
    });
    // 类别/类型字段兼容两种来源：
    // - 知识库列表接口返回 ingredient_category / item_type
    // - extractFoodItemKnowledge 解析结果返回 category / type
    const hasLegacyCategory = raw.ingredient_category !== undefined && raw.ingredient_category !== null && trim(raw.ingredient_category) !== '';
    const categoryRaw = hasLegacyCategory ? raw.ingredient_category : raw.category;
    const typeRaw = raw.item_type !== undefined && raw.item_type !== null ? raw.item_type : raw.type;
    // 归一化出标准值，并对应到 picker 的 index
    base.matchCategory = CATEGORIES[optionIndex(CATEGORIES, categoryRaw)];
    const typeValue = toFoodType(typeRaw);
    base.matchType = typeValue || FOOD_TYPES[FOOD_TYPES.length - 1];
    base.item_typeIndex = FOOD_TYPES.indexOf(base.matchType);
    if (base.item_typeIndex < 0) base.item_typeIndex = FOOD_TYPES.length - 1;
    base.ingredient_categoryIndex = CATEGORIES.indexOf(base.matchCategory);
    base.ingredient_category = base.matchCategory;
    base.item_type = base.matchType;
    return base;
}

Page({
    data: {
        categories: CATEGORIES,
        foodTypes: FOOD_TYPES,
        panel: 'none',
        foodItems: [],
        knowledgeList: [],
        kbDrafts: [],
        kbFiles: [],
        kbDetail: null,
        saving: false,
        savingItems: false,
        savingParsed: false,
        showQA: false,
        qaContext: ''
    },

    onShow() {
        const self = this;
        if (!this._localFileToken) return;
        const token = this._localFileToken;
        const kind = this._localFileKind;
        this._localFileToken = null;
        this._localFileKind = null;
        api.waitLocalFiles(token, function (picked) {
            if (kind === 'knowledge') {
                self.handlePickedKnowledgeFiles(picked.files);
            } else {
                self.handlePickedFoodFiles(picked.files);
            }
        });
    },

    noop() {},

    // ---------- 知识库列表 ----------
    loadKnowledgeList() {
        const self = this;
        api.getFoodItemKnowledge().then(function (list) {
            const raw = Array.isArray(list) ? list : (list && Array.isArray(list.data) ? list.data : []);
            self.applyKnowledgeList(raw || []);
        }).catch(function (err) {
            console.error('[supplier] 加载食品知识库失败', err);
            self.applyKnowledgeList([]);
        });
    },

    applyKnowledgeList(rawList) {
        const list = (rawList || []).map(normalizeKnowledge);
        const self = this;
        this.setData({ knowledgeList: list }, function () {
            const items = self.data.foodItems.map(function (item) {
                return self.buildFoodItem(item, item, list);
            });
            self.setData({ foodItems: items });
        });
    },

    // ---------- 食品清单 ----------
    chooseFoodFile() {
        const self = this;
        api.chooseFiles({
            count: 1,
            extension: ['txt', 'pdf', 'docx', 'jpg', 'jpeg', 'png']
        }).then(function (res) {
            if (res.h5) {
                self._localFileToken = res.token;
                self._localFileKind = 'food';
                return;
            }
            self.handlePickedFoodFiles(res);
        }).catch(function (err) {
            if (err && err.cancel) return;
            wx.showToast({ title: '选择文件失败', icon: 'none' });
        });
    },

    handlePickedFoodFiles(files) {
        const self = this;
        const file = files && files[0];
        if (!file) return;
        wx.showLoading({ title: '正在解析…' });
        Promise.all([
            api.uploadFoodItemFile(file.path),
            api.getFoodItemKnowledge()
        ]).then(function (results) {
            wx.hideLoading();
            const list = results[0];
            const raw = Array.isArray(list) ? list : (list && Array.isArray(list.data) ? list.data : []);
            const kbRaw = results[1];
            const kbList = Array.isArray(kbRaw) ? kbRaw : (kbRaw && Array.isArray(kbRaw.data) ? kbRaw.data : []);
            const knowledgeList = (kbList || []).map(normalizeKnowledge);
            self.setData({ knowledgeList: knowledgeList });
            if (!raw || !raw.length) {
                self.setData({ foodItems: [] });
                wx.showToast({ title: '未识别到食品', icon: 'none' });
                return;
            }
            const items = raw.map(function (row) { return self.buildFoodItem(row, null, knowledgeList); });
            self.setData({ foodItems: items });
            wx.showToast({ title: '已识别 ' + items.length + ' 项', icon: 'success' });
        }).catch(function (err) {
            wx.hideLoading();
            console.error('[supplier] 清单解析失败', err);
            wx.showToast({ title: '清单解析失败', icon: 'none' });
        });
    },

    buildFoodItem(source, previous, knowledgeList) {
        const list = knowledgeList || this.data.knowledgeList || [];
        const item = {
            name: trim(source.name),
            category: trim(source.category) || CATEGORIES[0],
            categoryIndex: optionIndex(CATEGORIES, source.category),
            quantity: trim(source.quantity)
        };
        const typeValue = toFoodType(source.type) || FOOD_TYPES[0];
        item.type = typeValue;
        item.typeIndex = FOOD_TYPES.indexOf(typeValue);
        if (item.typeIndex < 0) item.typeIndex = 0;
        if (CATEGORIES.indexOf(item.category) < 0) item.category = CATEGORIES[item.categoryIndex];

        // 用归一化后的类别/类型与知识库列表联动过滤，选项即 api.getFoodItemKnowledge 返回条目的 name
        const matched = list.filter(function (kb) {
            return kb.matchCategory === item.category && kb.matchType === item.type;
        });
        item.knowledgeOptions = matched;
        // 第 0 项为「不选择」，保证食品默认无知识库，且用户能选中第一项真实知识库 / 再次清空
        item.knowledgeNames = ['不选择'].concat(matched.map(function (kb) { return kb.name; }));
        const prevName = previous && previous.knowledgeName ? previous.knowledgeName : '';
        const found = prevName ? item.knowledgeNames.indexOf(prevName) : -1;
        const idx = found > 0 ? found : 0;
        item.knowledgeIndex = idx;
        item.knowledgeName = idx > 0 ? item.knowledgeNames[idx] : '';
        return item;
    },

    onFoodInput(event) {
        const ds = event.currentTarget.dataset;
        this.setData({ ['foodItems[' + Number(ds.index) + '].' + ds.field]: event.detail.value });
    },

    onFoodPickerChange(event) {
        const ds = event.currentTarget.dataset;
        const index = Number(ds.index);
        const idx = Number(event.detail.value);
        const items = this.data.foodItems.slice();
        const source = Object.assign({}, items[index]);
        if (ds.field === 'category') {
            source.category = CATEGORIES[idx];
        } else {
            source.type = FOOD_TYPES[idx];
        }
        items[index] = this.buildFoodItem(source, items[index], this.data.knowledgeList);
        this.setData({ foodItems: items });
    },

    onKnowledgeChange(event) {
        const index = Number(event.currentTarget.dataset.index);
        const idx = Number(event.detail.value);
        const items = this.data.foodItems.slice();
        const item = Object.assign({}, items[index]);
        item.knowledgeIndex = idx;
        item.knowledgeName = idx > 0 ? (item.knowledgeNames[idx] || '') : '';
        items[index] = item;
        this.setData({ foodItems: items });
    },

    // ---------- 食品清单入库 ----------
    confirmFoodItems() {
        if (!this.data.foodItems.length) {
            wx.showToast({ title: '请先上传清单', icon: 'none' });
            return;
        }
        if (this.data.savingItems) return;
        const list = this.data.foodItems.map(function (item) {
            const kb = item.knowledgeIndex > 0 ? item.knowledgeOptions[item.knowledgeIndex - 1] : null;
            return {
                name: item.name,
                category: item.category,
                type: item.type,
                quantity: item.quantity || null,
                knowledge_id: kb && kb.id !== undefined && kb.id !== null ? kb.id : null
            };
        });
        this.setData({ savingItems: true });
        const self = this;
        api.addFoodItemList(list).then(function () {
            self.setData({ savingItems: false });
            wx.showToast({ title: '已入库', icon: 'success' });
        }).catch(function (err) {
            self.setData({ savingItems: false });
            console.error('[supplier] 食品清单入库失败', err);
            wx.showToast({ title: '入库失败', icon: 'none' });
        });
    },

    openKnowledgeDetail(event) {
        const index = Number(event.currentTarget.dataset.index);
        const item = this.data.foodItems[index];
        if (!item || item.knowledgeIndex <= 0) return;
        this.setData({ kbDetail: item.knowledgeOptions[item.knowledgeIndex - 1] || null });
    },

    closeKnowledgeDetail() {
        this.setData({ kbDetail: null });
    },

    // ---------- 新建食品知识库 ----------
    openKnowledgeCreate() {
        this.setData({ panel: 'knowledge', kbDrafts: [blankKnowledge()], kbFiles: [], kbDetail: null });
    },

    closeKnowledgeCreate() {
        this.setData({ panel: 'none', kbDrafts: [], kbFiles: [] });
    },

    onKbInput(event) {
        const ds = event.currentTarget.dataset;
        const index = Number(ds.index);
        const drafts = this.data.kbDrafts.slice();
        const draft = Object.assign({}, drafts[index]);
        draft[ds.field] = event.detail.value;
        drafts[index] = draft;
        this.setData({ kbDrafts: drafts });
    },

    onKbPickerChange(event) {
        const ds = event.currentTarget.dataset;
        const index = Number(ds.index);
        const idx = Number(event.detail.value);
        const drafts = this.data.kbDrafts.slice();
        const draft = Object.assign({}, drafts[index]);
        if (ds.field === 'ingredient_category') {
            draft.ingredient_category = CATEGORIES[idx];
            draft.ingredient_categoryIndex = idx;
        } else {
            draft.item_type = FOOD_TYPES[idx];
            draft.item_typeIndex = idx;
        }
        drafts[index] = draft;
        this.setData({ kbDrafts: drafts });
    },

    addKbDraft() {
        const drafts = this.data.kbDrafts.slice();
        drafts.push(blankKnowledge());
        this.setData({ kbDrafts: drafts });
    },

    removeKbDraft(event) {
        const index = Number(event.currentTarget.dataset.index);
        if (this.data.kbDrafts.length <= 1) {
            wx.showToast({ title: '至少保留一项', icon: 'none' });
            return;
        }
        const drafts = this.data.kbDrafts.slice();
        drafts.splice(index, 1);
        this.setData({ kbDrafts: drafts });
    },

    // 多次选择，先累积到待上传列表，不立即调用上传
    chooseKnowledgeFiles() {
        const self = this;
        api.chooseFiles({
            count: 9,
            extension: ['txt', 'pdf', 'docx', 'jpg', 'jpeg', 'png']
        }).then(function (res) {
            if (res.h5) {
                self._localFileToken = res.token;
                self._localFileKind = 'knowledge';
                return;
            }
            self.handlePickedKnowledgeFiles(res);
        }).catch(function (err) {
            if (err && err.cancel) return;
            wx.showToast({ title: '选择文件失败', icon: 'none' });
        });
    },

    handlePickedKnowledgeFiles(files) {
        const picked = (files || []).map(function (file) {
            return { path: file.path, name: file.name || '未命名文件' };
        });
        if (!picked.length) return;
        this.setData({ kbFiles: this.data.kbFiles.concat(picked) });
        wx.showToast({ title: '已添加 ' + picked.length + ' 个文件', icon: 'none' });
    },

    removeKbFile(event) {
        const index = Number(event.currentTarget.dataset.index);
        const files = this.data.kbFiles.slice();
        files.splice(index, 1);
        this.setData({ kbFiles: files });
    },

    // 选够文件后一次性解析：每个文件调 parseImageFile 得结构化列表，原样拼接后传给 extractFoodItemKnowledge 生成一条知识库
    parseKnowledgeFiles() {
        const files = this.data.kbFiles;
        if (!files.length) {
            wx.showToast({ title: '请先选择文件', icon: 'none' });
            return;
        }
        const self = this;
        const paths = files.map(function (file) { return file.path; });
        wx.showLoading({ title: '正在解析…' });
        Promise.all(paths.map(function (path) { return api.parseImageFile(path); }))
            .then(function (results) {
                const textList = [];
                (results || []).forEach(function (part) {
                    if (Array.isArray(part)) {
                        textList.push.apply(textList, part);
                    } else if (part) {
                        textList.push(part);
                    }
                });
                if (!textList.length) {
                    wx.hideLoading();
                    wx.showToast({ title: '未解析到文本内容', icon: 'none' });
                    return;
                }
                return api.extractFoodItemKnowledge(textList).then(function (data) {
                    wx.hideLoading();
                    const row = Array.isArray(data) ? data[0] : data;
                    if (!row || typeof row !== 'object') {
                        wx.showToast({ title: '未解析到知识库内容', icon: 'none' });
                        return;
                    }
                    const draft = normalizeKnowledge(row);
                    const current = self.data.kbDrafts.slice();
                    const first = current[0];
                    const isBlank = first && !trim(first.name) && !trim(first.description) && !trim(first.ingredient_feature);
                    const next = (isBlank && current.length === 1) ? [draft] : current.concat([draft]);
                    self.setData({ kbDrafts: next, kbFiles: [] });
                    wx.showToast({ title: '解析完成，请确认', icon: 'success' });
                });
            })
            .catch(function (err) {
                wx.hideLoading();
                console.error('[supplier] 知识库文件解析失败', err);
                wx.showToast({ title: '文件解析失败', icon: 'none' });
            });
    },

    submitKnowledge() {
        const drafts = this.data.kbDrafts.filter(function (d) { return !!trim(d.name); }).map(function (d) {
            return {
                name: trim(d.name),
                ingredient_category: d.ingredient_category,
                item_type: d.item_type,
                ingredient_feature: d.ingredient_feature || '',
                quantity: d.quantity || '',
                description: d.description || '',
                recommended_recipe: d.recommended_recipe || ''
            };
        });
        if (!drafts.length) {
            wx.showToast({ title: '请填写知识库名称', icon: 'none' });
            return;
        }
        if (this.data.saving) return;
        this.setData({ saving: true });
        const self = this;
        api.addFoodItemKnowledge(drafts).then(function () {
            self.setData({ saving: false, panel: 'none', kbDrafts: [] });
            wx.showToast({ title: '已入库', icon: 'success' });
            self.loadKnowledgeList();
        }).catch(function (err) {
            self.setData({ saving: false });
            console.error('[supplier] 知识库入库失败', err);
            wx.showToast({ title: '入库失败', icon: 'none' });
        });
    },

    // 解析结果下方的独立入库按钮：只提交当前解析/编辑出的知识库草稿
    submitParsedKnowledge() {
        const drafts = this.data.kbDrafts.filter(function (d) { return !!trim(d.name); }).map(function (d) {
            return {
                name: trim(d.name),
                ingredient_category: d.ingredient_category,
                item_type: d.item_type,
                ingredient_feature: d.ingredient_feature || '',
                quantity: d.quantity || '',
                description: d.description || '',
                recommended_recipe: d.recommended_recipe || ''
            };
        });
        if (!drafts.length) {
            wx.showToast({ title: '请填写知识库名称', icon: 'none' });
            return;
        }
        if (this.data.savingParsed) return;
        this.setData({ savingParsed: true });
        const self = this;
        api.addFoodItemKnowledge(drafts).then(function () {
            self.setData({ savingParsed: false, panel: 'none', kbDrafts: [], kbFiles: [] });
            wx.showToast({ title: '解析结果已入库', icon: 'success' });
            self.loadKnowledgeList();
        }).catch(function (err) {
            self.setData({ savingParsed: false });
            console.error('[supplier] 解析结果入库失败', err);
            wx.showToast({ title: '入库失败', icon: 'none' });
        });
    },

    goQA(event) {
        const index = event.currentTarget.dataset.index;
        const food = this.data.foodItems[index];
        this.setData({ qaContext: (food && food.name) || '', showQA: true });
    },

    closeQA() {
        this.setData({ showQA: false });
    }
});
