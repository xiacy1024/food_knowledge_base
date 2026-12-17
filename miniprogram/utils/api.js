
//'http://192.168.50.23:8000/api' 
// http://192.168.71.83:8000/api

const base_url = 'http://192.168.50.23:8000/api'
const ENDPOINTS = {
  recipe: '/get_recipe_by_category',
  uploadRecipeFile: '/upload_recipe_file',
  addRecipe: '/add_recipe'
}

function errorText(res) {
  const body = res && res.data;
  if (body && typeof body === 'object' && body.message) return body.message;
  return 'HTTP ' + (res && res.statusCode);
}

function unwrap(body) {
  const isEnvelope = body && typeof body === 'object' && !Array.isArray(body) &&
      'code' in body && 'message' in body && 'data' in body;
  if (isEnvelope) {
      if (body.code !== 0) {
          throw new Error(body.message || '请求失败');
      }
      return body.data;
  }
  return body;
}

function requestJson(path, method, data) {
  return new Promise(function (resolve, reject) {
      wx.request({
          url: base_url + path,
          method: method,
          data: data || {},
          success: function (res) {
              if (res.statusCode >= 200 && res.statusCode < 300) {
                  try {
                      resolve(unwrap(res.data));
                  } catch (error) {
                      reject(error);
                  }
              } else {
                  reject(new Error(errorText(res)));
              }
          },
          fail: reject
      });
  });
}

module.exports = {
  getRecipe: function(category){
      return requestJson(ENDPOINTS.recipe + '?category=' + encodeURIComponent(category), 'GET')
  },
  addRecipe: function(data){
     return requestJson(ENDPOINTS.addRecipe, 'Post', data)
  },
  uploadRecipeFile: function (filePath, extra) {
    return new Promise(function (resolve, reject) {
        wx.uploadFile({
            url: base_url + ENDPOINTS.uploadRecipeFile,
            filePath: filePath,
            name: 'file',
            formData: extra || {}, 
            success: function (res) {
                if (res.statusCode < 200 || res.statusCode >= 300) {
                    reject(new Error(errorText({ statusCode: res.statusCode, data: res.data })));
                    return;
                }
                try {
                    resolve(unwrap(JSON.parse(res.data)));
                } catch (e) {
                    reject(e && e.message ? e : new Error('上传返回格式错误'));
                }
            },
            fail: reject
        });
    });
},
}
// 食材知识库前端接口层（Mock 实现）。
// 后端就绪后，把 ask() 内部的 setTimeout 替换为 wx.request 即可：
// wx.request({ url: ingredient.knowledge.askEndpoint, method: 'POST', data: { question: question } })
// 页面只依赖 { data, error } 结构，不需要改动。

const ENDPOINT_TEMPLATE = '/api/knowledge/{ingredientId}/ask';

function getKnowledgeBase(ingredient) {
    if (!ingredient) return { data: null, error: 'INVALID_INGREDIENT' };
    const base = ingredient.knowledge || { enabled: false, docCount: 0, endpoint: '', qa: [] };
    return {
        data: {
            ingredientId: ingredient.id,
            enabled: base.enabled,
            docCount: base.docCount,
            endpoint: base.endpoint,
            askEndpoint: base.askEndpoint || ENDPOINT_TEMPLATE.replace('{ingredientId}', ingredient.id),
            docs: (base.qa || []).map(function (entry, index) {
                return { id: 'doc-' + index, title: entry.keys[0] };
            })
        },
        error: null
    };
}

function buildAnswer(ingredient, question) {
    const qa = (ingredient.knowledge && ingredient.knowledge.qa) || [];
    for (let i = 0; i < qa.length; i++) {
        const entry = qa[i];
        for (let j = 0; j < entry.keys.length; j++) {
            if (question.indexOf(entry.keys[j]) >= 0) return entry.answer;
        }
    }
    return '关于「' + ingredient.name + '」，目前知识库里有 ' +
        ((ingredient.knowledge && ingredient.knowledge.docCount) || 0) +
        ' 条资料。当前还剩 ' + ingredient.quantity + ' ' + ingredient.unit +
        '，建议存放在' + ingredient.storage + '处。可以试试问我「怎么做才好吃」或「能保存多久」。';
}

function ask(ingredient, question) {
    return new Promise(function (resolve) {
        const text = String(question || '').trim();
        if (!ingredient) {
            resolve({ data: null, error: 'INVALID_INGREDIENT' });
            return;
        }
        if (!text) {
            resolve({ data: null, error: 'EMPTY_QUESTION' });
            return;
        }
        setTimeout(function () {
            resolve({
                data: {
                    answer: buildAnswer(ingredient, text),
                    question: text,
                    ingredientName: ingredient.name,
                    source: 'mock',
                    endpoint: (ingredient.knowledge && ingredient.knowledge.askEndpoint) ||
                        ENDPOINT_TEMPLATE.replace('{ingredientId}', ingredient.id)
                },
                error: null
            });
        }, 320);
    });
}
/*
module.exports = {
    ENDPOINT_TEMPLATE: ENDPOINT_TEMPLATE,
    getKnowledgeBase: getKnowledgeBase,
    ask: ask
};*/
