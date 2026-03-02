/**
 * 通用工具函数
 */

/**
 * 生成安全的文件名（去除非法字符）
 * @param {string} name 原始名称
 * @returns {string}
 */
export function safeFileName(name) {
  return (name || 'Untitled').replace(/[\\/:*?"<>|]/g, '_').trim();
}

/**
 * 下载 Blob 为文件
 * @param {Blob} blob
 * @param {string} fileName
 */
export function downloadFile(blob, fileName) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, 500);
}

/**
 * 将 DataURL 转为指定格式的 Blob
 * @param {string} dataUrl
 * @param {string} ext 'jpg' | 'png'
 */
export function processImageBlob(dataUrl, ext) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const cvs = document.createElement('canvas');
      cvs.width = img.width;
      cvs.height = img.height;
      const ctx = cvs.getContext('2d');
      if (ext === 'jpg') {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, cvs.width, cvs.height);
      }
      ctx.drawImage(img, 0, 0);
      cvs.toBlob((blob) => resolve(blob), ext === 'jpg' ? 'image/jpeg' : 'image/png', 0.9);
    };
    img.src = dataUrl;
  });
}
