// 食材本地数据层：当前使用 Mock 数据 + 本地缓存。
// 后端接入时只需把这里的方法替换为接口请求，页面无需改动。

const STORAGE_KEY = 'family_food_ingredients_v1';
const STATE_VERSION = 1;

const UNITS = ['份', '个', '斤', '克', '袋', '盒', '瓶', '把'];
const STORAGE_OPTIONS = ['冷藏', '冷冻', '常温', '阴凉处'];
const CATEGORIES = ['蔬菜', '水果', '肉蛋', '水产', '乳品', '主食', '调味', '其他'];

function knowledge(id, docCount, qa) {
    return {
        enabled: true,
        docCount: docCount,
        endpoint: '/api/knowledge/' + id,
        askEndpoint: '/api/knowledge/' + id + '/ask',
        qa: qa
    };
}

const SEED_ITEMS = [
    {
        id: 'ing-001',
        name: '鸡蛋',
        quantity: 12,
        unit: '个',
        storage: '冷藏',
        category: '肉蛋',
        purchasedAt: '2026-11-28',
        expireAt: '2026-12-12',
        note: '土鸡蛋，做番茄炒蛋很香',
        knowledge: knowledge('ing-001', 6, [
            { keys: ['做法', '怎么吃', '炒', '菜'], answer: '推荐番茄炒蛋：鸡蛋加少许盐打散，热油炒至凝固盛出；番茄炒出汁后回锅翻匀即可。' },
            { keys: ['保存', '多久', '冷藏', '保质'], answer: '鸡蛋建议冷藏保存，温度稳定在 4℃ 左右，通常可以放 3 到 4 周；不要洗后再放。' },
            { keys: ['搭配', '营养'], answer: '鸡蛋和番茄、菠菜、牛奶都很搭；一天一个鸡蛋对大多数家庭是合适的量。' }
        ])
    },
    {
        id: 'ing-002',
        name: '番茄',
        quantity: 4,
        unit: '个',
        storage: '常温',
        category: '蔬菜',
        purchasedAt: '2026-11-29',
        expireAt: '2026-12-06',
        note: '准备做番茄牛腩',
        knowledge: knowledge('ing-002', 4, [
            { keys: ['做法', '怎么吃', '炒', '汤'], answer: '番茄去皮后炒出红油，加水和牛腩小火炖 40 分钟，最后加盐和一点糖提鲜。' },
            { keys: ['保存', '多久', '常温'], answer: '成熟度高的番茄建议 2 到 3 天内吃完；没熟透的可以常温避光放一周左右。' }
        ])
    },
    {
        id: 'ing-003',
        name: '西兰花',
        quantity: 1,
        unit: '颗',
        storage: '冷藏',
        category: '蔬菜',
        purchasedAt: '2026-11-29',
        expireAt: '2026-12-02',
        note: '快要到期，优先吃掉',
        knowledge: knowledge('ing-003', 3, [
            { keys: ['做法', '怎么吃', '焯水'], answer: '掰成小朵，沸水加少许盐焯 90 秒后过凉水，蒜末热油快炒即可保持脆绿。' },
            { keys: ['保存', '多久'], answer: '西兰花用厨房纸包住装袋冷藏，最好 3 到 5 天内食用，切开的要尽快吃完。' }
        ])
    },
    {
        id: 'ing-004',
        name: '三文鱼',
        quantity: 2,
        unit: '块',
        storage: '冷冻',
        category: '水产',
        purchasedAt: '2026-11-20',
        expireAt: '2026-12-20',
        note: '周末煎着吃',
        knowledge: knowledge('ing-004', 5, [
            { keys: ['做法', '怎么吃', '煎'], answer: '解冻后擦干水分，两面撒盐和黑胡椒；皮朝下中火煎 4 分钟，翻面再煎 2 分钟。' },
            { keys: ['保存', '多久', '冷冻'], answer: '冷冻可保存 1 到 2 个月；解冻后不要再次冷冻，当天吃完最安全。' }
        ])
    },
    {
        id: 'ing-005',
        name: '大米',
        quantity: 5,
        unit: '斤',
        storage: '常温',
        category: '主食',
        purchasedAt: '2026-11-15',
        expireAt: '2027-05-15',
        note: '密封米桶存放',
        knowledge: knowledge('ing-005', 2, [
            { keys: ['做法', '怎么吃', '煮饭'], answer: '米水比例约 1:1.2，浸泡 20 分钟再煮，煮好后焖 10 分钟口感更松软。' },
            { keys: ['保存', '多久'], answer: '放在阴凉干燥处密封保存，避免受潮；夏天建议一个月内吃完。' }
        ])
    },
    {
        id: 'ing-006',
        name: '牛奶',
        quantity: 2,
        unit: '盒',
        storage: '冷藏',
        category: '乳品',
        purchasedAt: '2026-11-27',
        expireAt: '2026-12-04',
        note: '早餐搭配麦片',
        knowledge: knowledge('ing-006', 3, [
            { keys: ['做法', '怎么吃', '早餐'], answer: '牛奶加热到温热（不要煮沸）后搭配麦片或全麦面包，是很省事的早餐。' },
            { keys: ['保存', '多久', '冷藏'], answer: '开封前冷藏保存，开封后建议 24 小时内喝完。' }
        ])
    },
    {
        id: 'ing-007',
        name: '生姜',
        quantity: 1,
        unit: '块',
        storage: '阴凉处',
        category: '调味',
        purchasedAt: '2026-11-10',
        expireAt: '2026-12-25',
        note: '',
        knowledge: knowledge('ing-007', 2, [
            { keys: ['做法', '怎么吃', '去腥'], answer: '切片或拍碎后与肉类冷水下锅，焯水时能有效去腥；煮汤放两三片即可。' },
            { keys: ['保存', '多久'], answer: '整块姜放在通风阴凉处可存两三周；切开后用保鲜膜包好冷藏。' }
        ])
    },
    {
        id: 'ing-008',
        name: '嫩豆腐',
        quantity: 1,
        unit: '盒',
        storage: '冷藏',
        category: '其他',
        purchasedAt: '2026-11-30',
        expireAt: '2026-12-03',
        note: '做麻婆豆腐',
        knowledge: knowledge('ing-008', 4, [
            { keys: ['做法', '怎么吃', '麻婆'], answer: '豆腐切块后盐水浸泡 5 分钟；肉末炒香后加豆瓣酱和汤，下豆腐小火炖 3 分钟，撒花椒粉出锅。' },
            { keys: ['保存', '多久'], answer: '豆腐买回后尽快冷藏，盒装未开封可按包装日期食用，开封后当天吃完。' }
        ])
    }
];

function clone(value) {
    return JSON.parse(JSON.stringify(value));
}

function readState() {
    try {
        const stored = wx.getStorageSync(STORAGE_KEY);
        if (stored && stored.version === STATE_VERSION && Array.isArray(stored.items)) {
            return stored;
        }
    } catch (error) {
        // 缓存不可用时退回 Mock 数据
    }
    const initial = { version: STATE_VERSION, items: clone(SEED_ITEMS) };
    writeState(initial);
    return initial;
}

function writeState(state) {
    try {
        wx.setStorageSync(STORAGE_KEY, state);
        return null;
    } catch (error) {
        return 'CLIENT_EXCEPTION';
    }
}

function daysUntil(dateText) {
    if (!dateText) return null;
    const target = new Date(String(dateText).replace(/-/g, '/'));
    if (isNaN(target.getTime())) return null;
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    return Math.round((target.getTime() - today.getTime()) / 86400000);
}

function decorate(item) {
    const days = daysUntil(item.expireAt);
    let expiryText = '未设置保质期';
    let expiringSoon = false;
    if (days !== null) {
        if (days < 0) {
            expiryText = '已过期 ' + (-days) + ' 天';
            expiringSoon = true;
        } else if (days === 0) {
            expiryText = '今天到期';
            expiringSoon = true;
        } else if (days <= 3) {
            expiryText = '还剩 ' + days + ' 天';
            expiringSoon = true;
        } else {
            expiryText = item.expireAt + ' 到期';
        }
    }
    return Object.assign({}, item, {
        quantityText: item.quantity + ' ' + item.unit,
        expiryText: expiryText,
        expiringSoon: expiringSoon,
        knowledgeDocs: item.knowledge ? item.knowledge.docCount : 0
    });
}

function makeId() {
    return 'ing-' + Date.now().toString(36) + '-' + Math.floor(Math.random() * 1000).toString(36);
}

function normalizeKnowledge(payload) {
    const id = makeId();
    return {
        enabled: payload.knowledgeEnabled !== false,
        docCount: 0,
        endpoint: '/api/knowledge/' + id,
        askEndpoint: '/api/knowledge/' + id + '/ask',
        qa: []
    };
}

function list() {
    const state = readState();
    return { data: state.items.map(decorate), error: null };
}

function get(id) {
    if (!id) return { data: null, error: 'INVALID_ID' };
    const item = readState().items.find(function (entry) { return entry.id === id; });
    return item ? { data: decorate(item), error: null } : { data: null, error: 'NOT_FOUND_OR_FORBIDDEN' };
}

function create(payload) {
    const name = String((payload && payload.name) || '').trim();
    if (!name) return { data: null, error: 'INVALID_NAME' };
    const quantity = Number(payload.quantity);
    if (isNaN(quantity) || quantity < 0) return { data: null, error: 'INVALID_QUANTITY' };

    const id = makeId();
    const item = {
        id: id,
        name: name,
        quantity: quantity,
        unit: payload.unit || '份',
        storage: payload.storage || '冷藏',
        category: payload.category || '其他',
        purchasedAt: payload.purchasedAt || '',
        expireAt: payload.expireAt || '',
        note: payload.note || '',
        knowledge: normalizeKnowledge(payload)
    };

    const state = readState();
    state.items.unshift(item);
    const error = writeState(state);
    return error ? { data: null, error: error } : { data: decorate(item), error: null };
}

function createBatch(rows) {
    const created = [];
    const state = readState();
    for (let i = 0; i < rows.length; i++) {
        const row = rows[i];
        const name = String(row.name || '').trim();
        const quantity = Number(row.quantity);
        if (!name || isNaN(quantity) || quantity < 0) continue;
        const id = makeId();
        const item = {
            id: id,
            name: name,
            quantity: quantity,
            unit: row.unit || '份',
            storage: row.storage || '冷藏',
            category: row.category || '其他',
            purchasedAt: row.purchasedAt || '',
            expireAt: row.expireAt || '',
            note: row.note || '由清单导入',
            knowledge: normalizeKnowledge({ knowledgeEnabled: true })
        };
        state.items.unshift(item);
        created.push(item);
    }
    const error = writeState(state);
    return error ? { data: [], error: error } : { data: created.map(decorate), error: null };
}

const EDITABLE_FIELDS = ['name', 'quantity', 'unit', 'storage', 'category', 'purchasedAt', 'expireAt', 'note'];

function update(id, patch) {
    if (!id) return { data: null, error: 'INVALID_ID' };
    const hasField = EDITABLE_FIELDS.some(function (field) {
        return Object.prototype.hasOwnProperty.call(patch || {}, field);
    });
    if (!hasField) return { data: null, error: 'INVALID_PAYLOAD' };

    const state = readState();
    const index = state.items.findIndex(function (entry) { return entry.id === id; });
    if (index < 0) return { data: null, error: 'NOT_FOUND_OR_FORBIDDEN' };

    const next = Object.assign({}, state.items[index]);
    EDITABLE_FIELDS.forEach(function (field) {
        if (Object.prototype.hasOwnProperty.call(patch, field)) next[field] = patch[field];
    });
    if (Object.prototype.hasOwnProperty.call(patch, 'quantity')) {
        const quantity = Number(patch.quantity);
        if (isNaN(quantity) || quantity < 0) return { data: null, error: 'INVALID_QUANTITY' };
        next.quantity = quantity;
    }
    state.items[index] = next;
    const error = writeState(state);
    return error ? { data: null, error: error } : { data: decorate(next), error: null };
}

function remove(id) {
    if (!id) return { data: null, error: 'INVALID_ID' };
    const state = readState();
    const target = state.items.find(function (entry) { return entry.id === id; });
    if (!target) return { data: null, error: 'NOT_FOUND_OR_FORBIDDEN' };
    state.items = state.items.filter(function (entry) { return entry.id !== id; });
    const error = writeState(state);
    return error ? { data: null, error: error } : { data: decorate(target), error: null };
}

function resetDemo() {
    const state = { version: STATE_VERSION, items: clone(SEED_ITEMS) };
    const error = writeState(state);
    return error ? { data: [], error: error } : { data: state.items.map(decorate), error: null };
}

module.exports = {
    STORAGE_KEY: STORAGE_KEY,
    UNITS: UNITS,
    STORAGE_OPTIONS: STORAGE_OPTIONS,
    CATEGORIES: CATEGORIES,
    list: list,
    get: get,
    create: create,
    createBatch: createBatch,
    update: update,
    remove: remove,
    resetDemo: resetDemo
};
