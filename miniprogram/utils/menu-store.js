// 菜品知识库本地数据层。
// 当前使用 Mock 数据 + 本地缓存；后端接口就绪后，读写由 recipe-api 接管，本层作为降级/预览来源。

const STORAGE_KEY = 'family_food_recipes_v1';
const STATE_VERSION = 1;

// 菜品目录（对应后端 ingredient 表的 name 字段）
const CATEGORIES = ['鸡肉', '鸭肉', '猪肉', '牛肉', '羊肉', '其它'];

// 用户要求的 7 项菜品信息：
//   id(菜品id) / name(菜品名称) / category(所属目录)
//   ingredientRequirement(对原料的要求) / cookingMethod(制作方法)
//   taste(口味特点) / cookingDetails(制作细节，长文本)

const SEED_RECIPES = [
    {
        id: 'dish-001',
        name: '清蒸童子鸡',
        category: '鸡肉',
        ingredientRequirement: '崇明童子鸡一只，约 1.2kg；姜三片、小葱两根、料酒少许。',
        cookingMethod: '蒸',
        taste: '清淡鲜美，原汁原味，肉质细嫩。',
        cookingDetails: '鸡洗净后焯水去血沫，抹少许盐和料酒腌制 20 分钟。盘中垫姜片葱段，整鸡上锅，水开后大火蒸 25 分钟。取出后淋上蒸鱼豉油，撒葱花即可。蒸的时间不宜过长，否则肉质会柴。'
    },
    {
        id: 'dish-002',
        name: '宫保鸡丁',
        category: '鸡肉',
        ingredientRequirement: '鸡腿肉 300g，花生米 80g，干辣椒、花椒、葱姜蒜适量。',
        cookingMethod: '炒',
        taste: '糊辣荔枝味，酸甜微辣，下饭。',
        cookingDetails: '鸡腿肉切丁，加蛋清、淀粉抓匀腌制。调碗汁：生抽、老抽、香醋、白糖、淀粉、清水搅匀。热锅冷油下鸡丁滑散盛出；爆香干辣椒花椒和葱姜蒜，回锅鸡丁，倒入碗汁快速翻炒，最后拌入花生米出锅。'
    },
    {
        id: 'dish-003',
        name: '啤酒鸭',
        category: '鸭肉',
        ingredientRequirement: '番鸭半只，啤酒一罐，姜、蒜、八角、桂皮适量。',
        cookingMethod: '炖',
        taste: '咸鲜微甜，鸭肉酥烂，带麦芽香。',
        cookingDetails: '鸭块冷水下锅焯水去腥，沥干。煸炒鸭块至出油微黄，下姜蒜八角桂皮炒香，倒入啤酒没过鸭肉。大火烧开转小火炖 40 分钟，收汁后加盐和生抽调味，撒蒜苗出锅。'
    },
    {
        id: 'dish-004',
        name: '红烧肉',
        category: '猪肉',
        ingredientRequirement: '带皮五花肉 500g，冰糖 30g，生抽、老抽、八角、姜片适量。',
        cookingMethod: '炖',
        taste: '肥而不腻，软糯香甜，入口即化。',
        cookingDetails: '五花肉切方块，冷水下锅焯水洗净。锅中少油下冰糖小火炒至枣红色，下肉块翻炒上色，加生抽老抽姜片八角。倒入热水没过肉，大火烧开转小火炖 60 分钟，最后大火收汁至浓稠挂汁。'
    },
    {
        id: 'dish-005',
        name: '番茄牛腩',
        category: '牛肉',
        ingredientRequirement: '牛腩 600g，番茄两个，洋葱半个，姜片、番茄酱适量。',
        cookingMethod: '炖',
        taste: '酸甜浓郁，牛腩软烂，汤汁拌饭极佳。',
        cookingDetails: '牛腩切块焯水洗净。番茄去皮切块，洋葱切丝。热油炒香洋葱和番茄，加番茄酱炒出红油，下牛腩翻炒，倒入热水没过食材。小火炖 90 分钟至牛腩软烂，加盐和少许糖调味。'
    },
    {
        id: 'dish-006',
        name: '清炖羊肉汤',
        category: '羊肉',
        ingredientRequirement: '羊腿肉 500g，白萝卜半根，姜、葱、花椒、料酒适量。',
        cookingMethod: '煮',
        taste: '汤色清亮，鲜香不膻，温补。',
        cookingDetails: '羊肉切块冷水下锅，加姜片料酒焯水去血沫，捞出冲洗干净。砂锅加足量热水，放入羊肉、姜片、葱段和十几粒花椒，大火烧开撇净浮沫，转小火炖 60 分钟。加入白萝卜块再炖 20 分钟，出锅前加盐和香菜。'
    },
    {
        id: 'dish-007',
        name: '家常豆腐',
        category: '其它',
        ingredientRequirement: '北豆腐一块，瘦肉末 100g，豆瓣酱、蒜苗适量。',
        cookingMethod: '炒',
        taste: '咸香入味，豆腐外嫩里滑。',
        cookingDetails: '豆腐切厚片，平底锅煎至两面金黄盛出。锅中下肉末炒散，加豆瓣酱炒出红油，放入豆腐和少许清水焖 3 分钟，加生抽调味，撒蒜苗段翻匀出锅。'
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
    const initial = { version: STATE_VERSION, items: clone(SEED_RECIPES) };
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

function makeId() {
    return 'dish-' + Date.now().toString(36) + '-' + Math.floor(Math.random() * 1000).toString(36);
}

function list() {
    const state = readState();
    return { data: state.items.slice(), error: null };
}

function listByCategory(category) {
    const state = readState();
    const items = category
        ? state.items.filter(function (dish) { return dish.category === category; })
        : state.items.slice();
    return { data: items, error: null };
}

function get(id) {
    if (!id) return { data: null, error: 'INVALID_ID' };
    const dish = readState().items.find(function (entry) { return entry.id === id; });
    return dish ? { data: clone(dish), error: null } : { data: null, error: 'NOT_FOUND' };
}

function create(dish) {
    const name = String((dish && dish.name) || '').trim();
    if (!name) return { data: null, error: 'INVALID_NAME' };
    const record = {
        id: (dish.id && String(dish.id).trim()) || makeId(),
        name: name,
        category: CATEGORIES.indexOf(dish.category) >= 0 ? dish.category : '其它',
        ingredientRequirement: String(dish.ingredientRequirement || ''),
        cookingMethod: String(dish.cookingMethod || ''),
        taste: String(dish.taste || ''),
        cookingDetails: String(dish.cookingDetails || '')
    };
    const state = readState();
    const duplicated = state.items.find(function (entry) { return entry.name === record.name && entry.category === record.category; });
    if (duplicated) return { data: null, error: 'DUPLICATED' };
    state.items.unshift(record);
    const error = writeState(state);
    return error ? { data: null, error: error } : { data: clone(record), error: null };
}

function remove(id) {
    if (!id) return { data: null, error: 'INVALID_ID' };
    const state = readState();
    const target = state.items.find(function (entry) { return entry.id === id; });
    if (!target) return { data: null, error: 'NOT_FOUND' };
    state.items = state.items.filter(function (entry) { return entry.id !== id; });
    const error = writeState(state);
    return error ? { data: null, error: error } : { data: clone(target), error: null };
}

function resetDemo() {
    const state = { version: STATE_VERSION, items: clone(SEED_RECIPES) };
    const error = writeState(state);
    return error ? { data: [], error: error } : { data: state.items.slice(), error: null };
}

module.exports = {
    STORAGE_KEY: STORAGE_KEY,
    CATEGORIES: CATEGORIES,
    list: list,
    listByCategory: listByCategory,
    get: get,
    create: create,
    remove: remove,
    resetDemo: resetDemo
};
