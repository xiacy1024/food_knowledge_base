// 菜品知识库接口层。
// - 入库优先调用后端 POST /api/recipes；后端未就绪或请求失败时降级到本地缓存，并在 source 中标注。
// - 文件解析在本地完成，解析结果作为可编辑草稿交给页面，用户确认后才真正入库。

const menuStore = require('./menu-store');

// 可编辑表单字段（与 menu-store 的记录结构一致）
const FORM_FIELDS = ['id', 'name', 'category', 'ingredientRequirement', 'cookingMethod', 'taste', 'cookingDetails'];

// 字段别名：解析文件时把各种中文/英文表头归一到表单字段
const FIELD_ALIASES = {
    id: ['菜品id', 'id', '编号', '菜品编号'],
    name: ['菜品名称', '名称', '菜名', 'name'],
    category: ['目录', '分类', '类别', '所属目录', 'category'],
    ingredientRequirement: ['对原料的要求', '原料要求', '原料', '食材要求', 'ingredientrequirement', 'ingredient'],
    cookingMethod: ['制作方法', '做法', 'cookingmethod', 'method'],
    taste: ['口味特点', '口味', '味道', 'taste'],
    cookingDetails: ['制作细节', '细节', '做法详情', '步骤', '制作步骤', 'cookingdetails', 'details']
};

function normalizeKey(raw) {
    return String(raw || '').replace(/[:：\s_\-()（）]/g, '').toLowerCase();
}

// 建立 归一化别名 -> 表单字段 的查找表
const ALIAS_LOOKUP = {};
Object.keys(FIELD_ALIASES).forEach(function (field) {
    FIELD_ALIASES[field].forEach(function (alias) {
        ALIAS_LOOKUP[normalizeKey(alias)] = field;
    });
});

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

function resolveField(rawKey) {
    const key = normalizeKey(rawKey);
    if (!key) return null;
    if (ALIAS_LOOKUP[key]) return ALIAS_LOOKUP[key];
    // 容错：别名作为子串出现，例如「菜品名称(必填)」
    const matched = Object.keys(ALIAS_LOOKUP).find(function (alias) {
        return alias.length >= 2 && key.indexOf(alias) >= 0;
    });
    return matched ? ALIAS_LOOKUP[matched] : null;
}

// 解析CSV/表格文本：首行能匹配到 >=2 个字段时按列解析，返回草稿数组
function parseTable(text) {
    const lines = String(text || '').split(/\r?\n/).filter(function (line) { return line.trim(); });
    if (lines.length < 2) return null;
    const splitLine = function (line) {
        return line.indexOf('\t') >= 0 ? line.split('\t') : line.split(',');
    };
    const headers = splitLine(lines[0]).map(resolveField);
    const knownCount = headers.filter(Boolean).length;
    if (knownCount < 2) return null;

    const drafts = [];
    for (let i = 1; i < lines.length; i++) {
        const cells = splitLine(lines[i]);
        const draft = emptyDraft();
        let hasValue = false;
        headers.forEach(function (field, index) {
            if (field && cells[index] !== undefined) {
                draft[field] = String(cells[index]).trim();
                if (draft[field]) hasValue = true;
            }
        });
        if (hasValue) drafts.push(draft);
    }
    return drafts.length ? drafts : null;
}

// 解析「字段: 值」文本，返回单份草稿
function parseKeyValue(text) {
    const lines = String(text || '').split(/\r?\n/);
    const draft = emptyDraft();
    let currentField = null;

    lines.forEach(function (rawLine) {
        const line = rawLine.replace(/\s+$/, '');
        if (!line.trim()) return;
        const match = line.match(/^\s*([^:：]+)[:：]\s*(.*)$/);
        if (match) {
            const field = resolveField(match[1]);
            const value = String(match[2] || '').trim();
            if (field) {
                currentField = field;
                draft[field] = value;
                return;
            }
            // 未知字段：若正处在长文本中则并入，否则忽略
            if (currentField === 'cookingDetails') {
                draft.cookingDetails += (draft.cookingDetails ? '\n' : '') + line.trim();
            }
            return;
        }
        // 无冒号的续行：并入当前字段（主要是制作细节的多行文本）
        if (currentField) {
            const addition = line.trim();
            if (currentField === 'cookingDetails') {
                draft.cookingDetails += (draft.cookingDetails ? '\n' : '') + addition;
            } else if (addition) {
                draft[currentField] += (draft[currentField] ? ' ' : '') + addition;
            }
        }
    });
    return draft;
}

// 对外：把文件内容解析成草稿数组（至少一道菜）
function parseRecipeText(text) {
    const tableDrafts = parseTable(text);
    if (tableDrafts) return tableDrafts;
    const draft = parseKeyValue(text);
    const filled = FORM_FIELDS.some(function (field) {
        return field !== 'category' && String(draft[field] || '').trim();
    });
    return filled ? [draft] : [];
}

function getApiBase() {
    try {
        const app = getApp();
        if (app && app.globalData && app.globalData.apiBaseUrl) {
            return String(app.globalData.apiBaseUrl).replace(/\/+$/, '');
        }
    } catch (error) {
        // 非小程序运行时忽略
    }
    return '';
}

// 前端结构 -> 后端 recipe 表字段
function buildPayload(dish) {
    return {
        name: dish.name,
        ingredient_requirement: dish.ingredientRequirement || '',
        ingredient_name: dish.category || '其它',
        cooking_method: dish.cookingMethod || '',
        cooking_details: dish.cookingDetails || '',
        taste: dish.taste || ''
    };
}

function listRecipes(category) {
    return { data: menuStore.listByCategory(category).data, error: null, source: 'local' };
}

module.exports = {
    FORM_FIELDS: FORM_FIELDS,
    CATEGORIES: menuStore.CATEGORIES,
    emptyDraft: emptyDraft,
    parseRecipeText: parseRecipeText,
    buildPayload: buildPayload,
    listRecipes: listRecipes
};
