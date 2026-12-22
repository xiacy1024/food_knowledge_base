const api = require('../../utils/api')

const CATEGORIES = ['鸡肉', '鸭肉', '猪肉', '牛肉', '羊肉', '其它'];

function emptyDraft() {
  return {
      id: '',
      name: '',
      category: '鸡肉',
      ingredientRequirement: '',
      cookingMethod: '',
      taste: '',
      cookingDetails: ''
  };
}

function blankForm() {
    return emptyDraft();
}

Page({
    data: {
        categories: CATEGORIES,
        activeCategory: '鸡肉',
        dishes: [],
        // 面板：list 目录 | create 录入/解析 | preview 解析预览 | detail 详情
        panel: 'list',
        form: blankForm(),
        parsedDrafts: [],
        detail: null,
        saving: false,
        showQA: false,
        qaContext: '',
        currentId: 0
    },

    onLoad() {
        this.refresh();
    },

    onShow() {
        this.refresh();
        const self = this;
        if (this._localFileToken) {
            const token = this._localFileToken;
            this._localFileToken = null;
            api.waitLocalFiles(token, function (picked) {
                self.handlePickedFiles(picked.files);
            });
        }
    },

    refresh() {
        api.getRecipe(this.data.activeCategory).then((list) => {
          const rawList = Array.isArray(list) ? list : (list && Array.isArray(list.data) ? list.data : []);
            this.setData({ dishes: rawList || [] });
        })
        console.log(this.data.dishes)
    },

    switchCategory(event) {
        this.setData({ activeCategory: event.currentTarget.dataset.category }, this.refresh);
    },

    openCreate() {
        const form = blankForm();
        form.category = this.data.activeCategory;
        this.setData({ panel: 'create', form: form });
    },

    closePanel() {
        this.setData({ panel: 'list', saving: false });
    },

    noop() {},

    onFormInput(event) {
        const field = event.currentTarget.dataset.field;
        if (!field) return;
        this.setData({ ['form.' + field]: event.detail.value });
    },

    onCategoryChange(event) {
        this.setData({ 'form.category': CATEGORIES[Number(event.detail.value)] });
    },

    chooseFile() {
        const self = this;
        api.chooseFiles({
            count: 1,
            extension: ['txt', 'pdf', 'docx', 'jpg', 'jpeg', 'png']
        }).then(function (res) {
            if (res.h5) {
                // 走 H5 从手机文件系统选文件，结果在 onShow 里取
                self._localFileToken = res.token;
                return;
            }
            self.handlePickedFiles(res);
        }).catch(function (err) {
            if (err && err.cancel) return;
            wx.showToast({ title: '选择文件失败', icon: 'none' });
        });
    },

    handlePickedFiles(files) {
        const self = this;
        const file = files && files[0];
        if (!file) return;
        const { name, category } = this.data.form;
        wx.showLoading({ title: '正在解析…' });
        api.uploadRecipeFile(file.path, { name, category }).then(function (data) {
            wx.hideLoading();
            if (!data) {
                wx.showToast({ title: '未解析到内容', icon: 'none' });
                return;
            }
            const formFields = ["main_ingredient_requirement", "ingredient_all", "cooking_main_method", "cooking_steps", "cooking_time", "precaution", "taste"];
            const nextForm = Object.assign({}, self.data.form);
            formFields.forEach(k => {
                console.log(k, data[k]);
                if (data[k] !== undefined && data[k] !== null && data[k] !== '') {
                    nextForm[k] = data[k];
                }
            });
            self.setData({ form: nextForm });
            wx.showToast({ title: '解析完成，请确认', icon: 'success' });
        }).catch(function () {
            wx.hideLoading();
            wx.showToast({ title: '文件解析失败', icon: 'none' });
        });
    },

    editDraft(event) {
        const index = Number(event.currentTarget.dataset.index);
        const draft = this.data.parsedDrafts[index];
        if (!draft) return;
        this.setData({ form: Object.assign(blankForm(), draft), panel: 'create' });
    },

    confirmCreate() {
        const form = this.data.form;
        if (!String(form.name || '').trim()) {
            wx.showToast({ title: '请填写菜品名称', icon: 'none' });
            return;
        }
        if (this.data.saving) return;
        this.setData({ saving: true });
        const self = this;
        api.addRecipe(form).then(function (result) {
            self.setData({ saving: false });
            wx.showToast({ title: "已入库", icon: 'success' });
            self.setData({ panel: 'list', form: blankForm(), activeCategory: form.category || self.data.activeCategory });
            self.refresh();
        });
    },

    openDetail(event) {
        const index = event.currentTarget.dataset.index;
        const result = this.data.dishes[index];   
        this.setData({ detail: result, panel: 'detail' });
    },

    goQA() {
        const dish = this.data.detail;
        this.setData({ qaContext: (dish && dish.name) || '', showQA: true });
    },

    // 卡片上的「问问知识库」入口：与首页一致，打开通用知识库弹窗
    askDish(e) {
        var ds = e.currentTarget.dataset;
        this.setData({ qaContext: '', showQA: true, currentId: ds.id });
    },

    closeQA() {
        this.setData({ showQA: false });
    }

});
