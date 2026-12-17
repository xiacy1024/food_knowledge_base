App({
    globalData: {
        appName: '家里有啥',
        storageKey: 'family_food_ingredients_v1',
        knowledgeEndpoint: '/api/knowledge/{ingredientId}/ask',
        // 后端服务地址：留空时菜品入库走本地缓存；接入后端后填入，如 'http://localhost:8000'
        apiBaseUrl: '',
        recipeEndpoint: '/api/recipes'
    },
});
