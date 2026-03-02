/**
 * 弹窗与确认对话框
 * 用于导出选项、删除确认等交互
 */

let dialogResolver = null;

/**
 * 关闭对话框并返回结果（可由放弃按钮调用）
 * @param {*} value 返回值，null 表示放弃
 */
export function closeDialog(value) {
  const overlay = document.getElementById('custom-dialog-overlay');
  if (overlay) overlay.style.display = 'none';
  if (dialogResolver) {
    dialogResolver(value);
    dialogResolver = null;
  }
}

/**
 * 显示选项对话框（如导出格式选择）
 * @param {string} title 标题
 * @param {string} msg 说明文字
 * @param {string[]} options 选项按钮文字数组
 * @returns {Promise<string|null>} 用户选择的选项，或 null（放弃）
 */
export function showChoiceDialog(title, msg, options) {
  const overlay = document.getElementById('custom-dialog-overlay');
  const btnContainer = document.getElementById('dialog-buttons');
  document.getElementById('dialog-title').textContent = title;
  document.getElementById('dialog-msg').textContent = msg;
  btnContainer.innerHTML = '';

  overlay.style.display = 'flex';

  return new Promise((resolve) => {
    dialogResolver = resolve;
    options.forEach((opt) => {
      const btn = document.createElement('button');
      btn.className =
        'w-full py-3 bg-gray-800 text-white rounded-xl font-bold hover:bg-gray-700 transition-colors capitalize';
      btn.textContent = opt;
      btn.onclick = () => closeDialog(opt);
      btnContainer.appendChild(btn);
    });
  });
}
