
//'http://192.168.50.23:8000/api' 
// http://192.168.71.83:8000/api

const base_url = 'http://192.168.50.23:8000/api'

// 从手机文件系统选择本地文件（含 pdf/docx/txt）需要一个 H5 页面中转：
// 1. 把这个 HTML 部署到 HTTPS 域名；2. 在微信公众平台「开发管理 → 开发设置 → 业务域名」里配置该域名。
// 留空时，选文件弹窗里的「从手机文件选择」会提示先配置。
const LOCAL_FILE_PICKER_URL = 'https://local-file-picker.app.workbuddy.host/?sharecode=GJS6YF3VOW'

const IMAGE_EXTENSIONS = ['jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp']

const ENDPOINTS = {
  recipe: '/get_recipe_by_category',
  uploadRecipeFile: '/upload_recipe_file',
  addRecipe: '/add_recipe',
  uploadFoodItemFile: '/upload_food_item_file',
  getFoodItemKnowledge: '/get_food_item_knowledge',
  parseImageFile: '/parse_image_file',
  extractFoodItemKnowledge: '/extract_food_item_knowledge',
  addFoodItemKnowledge: '/add_food_item_knowledge',
  addFoodItemList: '/add_food_item_list',
  getFoodItem: '/get_food_item',
  smartAnswer: '/smart_answer'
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

// 通用文件上传：wx.uploadFile + 状态码校验 + envelope 解包。
// endpoint 为 ENDPOINTS 中的路径，formData 为可选附加表单字段。
function uploadFile(endpoint, filePath, formData) {
  return new Promise(function (resolve, reject) {
    wx.uploadFile({
      url: base_url + endpoint,
      filePath: filePath,
      name: 'file',
      formData: formData || {},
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
}

// ---------- 选文件：相册 / 手机文件系统 / 微信聊天记录 ----------

function isImageExt(name) {
  const ext = String(name || '').split('.').pop().toLowerCase();
  return IMAGE_EXTENSIONS.indexOf(ext) >= 0;
}

function cancelError() {
  const err = new Error('用户取消选择');
  err.cancel = true;
  return err;
}

// 从手机相册或拍照选图片（微信小程序原生支持的“本地文件”入口）
function pickFromAlbum(options) {
  return new Promise(function (resolve, reject) {
    wx.chooseMedia({
      count: options.count || 1,
      mediaType: ['image'],
      sourceType: ['album', 'camera'],
      sizeType: ['original'],
      success: function (res) {
        const files = (res.tempFiles || []).map(function (file) {
          const path = file.tempFilePath;
          let name = path.split('/').pop() || ('image.' + (file.fileType || 'jpg'));
          if (!isImageExt(name)) name += '.jpg';
          return { path: path, name: name, source: 'album' };
        });
        if (!files.length) return reject(cancelError());
        resolve(files);
      },
      fail: function () { reject(cancelError()); }
    });
  });
}

// 从微信聊天记录选文件（保留原路径，作为文档兜底）
function pickFromChat(options) {
  return new Promise(function (resolve, reject) {
    const params = {
      count: options.count || 1,
      type: 'file',
      success: function (res) {
        const files = (res.tempFiles || []).map(function (file) {
          return { path: file.path, name: file.name || '未命名文件', source: 'chat' };
        });
        if (!files.length) return reject(cancelError());
        resolve(files);
      },
      fail: function () { reject(cancelError()); }
    };
    if (options.extension && options.extension.length) params.extension = options.extension;
    wx.chooseMessageFile(params);
  });
}

// 调起 H5 页面从手机文件系统选文件，结果通过 web-view 中转页写回本地临时文件。
// 返回 { h5: true, token }，调用方在 onShow 里用 api.waitLocalFiles(token, cb) 取结果。
function openLocalFilePicker(options) {
  if (!LOCAL_FILE_PICKER_URL) {
    wx.showModal({
      title: '需要配置本地文件入口',
      content: '请先在 utils/api.js 配置 LOCAL_FILE_PICKER_URL（HTTPS 的 H5 页面地址），并在微信公众平台把它加入业务域名。',
      showCancel: false
    });
    return Promise.reject(cancelError());
  }
  const token = Date.now() + '_' + Math.random().toString(36).slice(2);
  const accept = (options.extension || []).map(function (ext) { return '.' + ext; }).join(',');
  const url = '/pages/uploader/uploader?token=' + encodeURIComponent(token) +
      '&pickerUrl=' + encodeURIComponent(LOCAL_FILE_PICKER_URL) +
      '&accept=' + encodeURIComponent(accept) +
      '&multiple=' + (options.count > 1 ? 1 : 0);
  return new Promise(function (resolve, reject) {
    wx.navigateTo({
      url: url,
      success: function () { resolve({ h5: true, token: token }); },
      fail: function (err) { reject(err); }
    });
  });
}

// 统一入口：手机相册 / 手机文件系统（H5）/ 微信聊天记录
function chooseFiles(options) {
  const opts = options || {};
  const itemList = ['从手机相册 / 拍照选择', '从手机文件选择（文档）', '从微信聊天记录选择'];
  return new Promise(function (resolve, reject) {
    wx.showActionSheet({
      itemList: itemList,
      success: function (res) {
        if (res.tapIndex === 0) {
          pickFromAlbum(opts).then(resolve, reject);
        } else if (res.tapIndex === 1) {
          openLocalFilePicker(opts).then(resolve, reject);
        } else {
          pickFromChat(opts).then(resolve, reject);
        }
      },
      fail: function () { reject(cancelError()); }
    });
  });
}

function takeLocalFiles(token) {
  if (!token) return null;
  const key = 'localPickedFiles_' + token;
  const data = wx.getStorageSync(key);
  if (!data) return null;
  wx.removeStorageSync(key);
  return data;
}

// H5 回传是异步的，onShow 可能先于 web-view 的 bindmessage 触发，这里轮询等待一小段时间
function waitLocalFiles(token, callback, maxWait) {
  const step = 100;
  const limit = maxWait || 3000;
  let waited = 0;
  function check() {
    const picked = takeLocalFiles(token);
    if (picked) {
      callback(picked);
      return;
    }
    waited += step;
    if (waited >= limit) {
      wx.showToast({ title: '读取本地文件失败，请重试', icon: 'none' });
      return;
    }
    setTimeout(check, step);
  }
  check();
}

module.exports = {
  chooseFiles: chooseFiles,
  takeLocalFiles: takeLocalFiles,
  waitLocalFiles: waitLocalFiles,
  getRecipe: function(category){
      return requestJson(ENDPOINTS.recipe + '?category=' + encodeURIComponent(category), 'GET')
  },
  addRecipe: function(data){
     return requestJson(ENDPOINTS.addRecipe, 'Post', data)
  },
  uploadRecipeFile: function (filePath, extra) {
    return uploadFile(ENDPOINTS.uploadRecipeFile, filePath, extra);
  },
  // 获取食品知识库列表：[{ id, name, ingredient_category, item_type, ... }]
  // 不传参：返回全部知识库（保持原有行为）
  // 传 knowledge_id：返回该 knowledge_id 对应的知识库（列表）
  getFoodItemKnowledge: function (knowledgeId) {
    if (knowledgeId === undefined || knowledgeId === null || knowledgeId === '') {
      return requestJson(ENDPOINTS.getFoodItemKnowledge, 'GET');
    }
    return requestJson(ENDPOINTS.getFoodItemKnowledge + '?knowledge_id=' + encodeURIComponent(knowledgeId), 'GET');
  },
  uploadFoodItemFile: function (filePath) {
    return uploadFile(ENDPOINTS.uploadFoodItemFile, filePath);
  },
  // 解析单个文件为文本字符串：后端 /parse_image_file 返回解析出的文本。
  parseImageFile: function (filePath) {
    return uploadFile(ENDPOINTS.parseImageFile, filePath);
  },
  // 根据解析结果列表生成食品知识库信息。text 为多个 parseImageFile 结果原样拼接的列表（每项如 {x, y, text, score}）。
  extractFoodItemKnowledge: function (text) {
    return requestJson(ENDPOINTS.extractFoodItemKnowledge, 'POST', { text: text });
  },
  // 入库：data 为知识库条目数组（每个元素含 name / ingredient_category / item_type /
  // ingredient_feature / quantity / description / recommended_recipe）。
  addFoodItemKnowledge: function (data) {
    return requestJson(ENDPOINTS.addFoodItemKnowledge, 'POST', data);
  },
  // 入库：data 为食品条目数组，每个元素含 name / category / type / knowledge_id。
  addFoodItemList: function (data) {
    return requestJson(ENDPOINTS.addFoodItemList, 'POST', data);
  },
  getFoodItem: function(){
    return requestJson(ENDPOINTS.getFoodItem, 'GET')
  },
  smartAnswer: function(question, currentPage, currentId, category){
    url = ENDPOINTS.smartAnswer + '?question=' + encodeURIComponent(question) + '&current_page=' + encodeURIComponent(currentPage)
    if (currentPage !=='首页') {
      url = url + '&current_id=' + currentId + '&category=' + encodeURIComponent(category)
    }
    return requestJson(url, 'GET')

  }
}
