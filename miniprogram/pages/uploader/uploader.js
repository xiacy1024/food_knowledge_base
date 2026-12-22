Page({
  data: {
    url: ''
  },

  onLoad(query) {
    const pickerUrl = decodeURIComponent(query.pickerUrl || '');
    if (!pickerUrl) {
      wx.showToast({ title: '未配置本地文件页面', icon: 'none' });
      return;
    }
    const sep = pickerUrl.indexOf('?') >= 0 ? '&' : '?';
    const url = pickerUrl + sep +
      'token=' + encodeURIComponent(query.token || '') +
      '&accept=' + encodeURIComponent(query.accept || '') +
      '&multiple=' + encodeURIComponent(query.multiple || '0');
    this.setData({ url: url });
  },

  // H5 通过 wx.miniProgram.postMessage 回传文件（base64）。
  // 该事件在 web-view 返回/销毁时送达，这里把 base64 写成小程序临时文件，
  // 再按 token 存到 storage，供原页面 onShow 取用。
  onMessage(event) {
    const list = event.detail && event.detail.data ? event.detail.data : [];
    const msg = list[list.length - 1];
    if (!msg || msg.type !== 'localFiles') return;

    const fs = wx.getFileSystemManager();
    const saved = [];
    (msg.files || []).forEach(function (file, index) {
      const name = file.name || ('local_' + index);
      const ext = name.indexOf('.') >= 0 ? name.slice(name.lastIndexOf('.')) : '';
      const filePath = wx.env.USER_DATA_PATH + '/local_' + Date.now() + '_' + index + ext;
      try {
        fs.writeFileSync(filePath, file.base64 || '', 'base64');
        saved.push({ path: filePath, name: name, source: 'local' });
      } catch (err) {
        console.error('[uploader] 写入本地文件失败', err);
      }
    });

    if (saved.length) {
      wx.setStorageSync('localPickedFiles_' + msg.token, { files: saved });
    } else {
      wx.showToast({ title: '文件读取失败，请重试', icon: 'none' });
    }
  }
});
