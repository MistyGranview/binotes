/**
 * Markdown 解析与预览
 * 修复原版问题：连续 ### 标题、项目列表缩进等
 * 参考阿里云 Markdown 语法指南实现完整支持
 */

// 使用 marked 库，需在 HTML 中引入
const marked = (typeof window !== 'undefined' && window.marked) || null;

/**
 * 配置 marked 以正确解析 Markdown
 * 解决：### 标题、列表缩进、引用块等
 */
function configureMarked() {
  if (!marked) return;
  marked.setOptions({
    gfm: true,
    breaks: true,
    pedantic: false,
    // 确保标题正确解析（# 后需空格）
    headerIds: false,
  });
}

/**
 * 预处理：确保 # 后有空格的标题格式（修复连续 ### 不解析问题）
 */
function normalizeHeaders(text) {
  return (text || '').replace(/^(#{1,6})([^\s#].*)$/gm, (_, hashes, rest) => `${hashes} ${rest}`);
}

/**
 * 解析 Markdown 为 HTML
 * @param {string} raw Markdown 原文
 * @returns {string} HTML 字符串
 */
export function parseMarkdown(raw) {
  if (!marked) return escapeHtml(raw);
  configureMarked();
  try {
    const normalized = normalizeHeaders(raw || '');
    return marked.parse(normalized);
  } catch {
    return escapeHtml(raw || '');
  }
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

/**
 * 获取预览区域的 CSS 类（用于引用块左边竖线、列表圆点等）
 */
export function getPreviewStyles() {
  return `
    .prose blockquote {
      border-left: 4px solid #374151;
      padding-left: 1rem;
      font-style: italic;
      color: #4b5563;
      background: #f9fafb;
      margin: 1rem 0;
    }
    #preview-area ul {
      list-style-type: disc !important;
      padding-left: 1.5rem !important;
      margin-bottom: 1rem;
    }
    #preview-area ul ul { list-style-type: circle !important; }
    #preview-area ul ul ul { list-style-type: square !important; }
    #preview-area ol {
      list-style-type: decimal !important;
      padding-left: 1.5rem !important;
      margin-bottom: 1rem;
    }
    #preview-area li { display: list-item !important; }
    #preview-area h1 { font-size: 2em; font-weight: bold; }
    #preview-area h2 { font-size: 1.5em; font-weight: bold; border-bottom: 1px solid #e5e7eb; }
    #preview-area h3 { font-size: 1.25em; font-weight: bold; }
    #preview-area h4, #preview-area h5, #preview-area h6 { font-size: 1em; font-weight: bold; }
  `;
}
