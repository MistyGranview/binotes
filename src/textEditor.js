/**
 * 文本编辑模式
 * 工具栏：加粗、斜体、划去、引用、列表、缩进/反缩进、预览
 * 支持 Tab / Shift+Tab 缩进
 */

import { state, getCurrentNote, persistNotes } from './state.js';
import { parseMarkdown } from './markdown.js';

const textarea = document.getElementById('markdown-input');
const previewArea = document.getElementById('preview-area');

// 当前行间距（同时作用于编辑与预览）
let currentLineHeight = 1.7;

/** 撤销栈：每次工具栏操作前压入当前内容与选区，Ctrl+Z 时弹出恢复 */
const UNDO_STACK_MAX = 50;
const undoStack = [];

function pushUndoState() {
  if (!textarea) return;
  undoStack.push({
    value: textarea.value,
    start: textarea.selectionStart,
    end: textarea.selectionEnd,
  });
  if (undoStack.length > UNDO_STACK_MAX) undoStack.shift();
}

function popUndoState() {
  if (undoStack.length === 0) return false;
  const s = undoStack.pop();
  textarea.value = s.value;
  textarea.selectionStart = s.start;
  textarea.selectionEnd = s.end;
  updateContent();
  return true;
}

/**
 * 对当前选区/当前行应用样式
 * @param {'bold'|'italic'|'strike'|'list'|'quote'} type
 */
export async function applyStyle(type) {
  if (!textarea) return;
  pushUndoState();
  const start = textarea.selectionStart;
  const end = textarea.selectionEnd;
  const text = textarea.value;

  // 多行选择时，列表/引用作用于每一行
  if ((type === 'list' || type === 'quote') && end > start) {
    const selected = text.slice(start, end);
    const lines = selected.split('\n');
    const allQuoted = type === 'quote' && lines.every((l) => !l.trim() || l.trim().startsWith('> '));
    const allListed =
      type === 'list' && lines.every((l) => !l.trim() || /^[-*]\s/.test(l.trim()));

    const processed = lines
      .map((line) => {
        if (!line.trim()) return line;
        if (type === 'quote') {
          if (allQuoted) return line.replace(/^(\s*)>\s?/, '$1');
          return line.replace(/^(\s*)/, '$1> ');
        }
        // list
        if (allListed) return line.replace(/^(\s*)[-*]\s?/, '$1');
        return line.replace(/^(\s*)/, '$1- ');
      })
      .join('\n');

    textarea.setRangeText(processed, start, end, 'preserve');
    await updateContent();
    textarea.focus();
    return;
  }

  // 单行操作：加粗/斜体/划线/单行列表/引用
  const beforeStart = text.substring(0, start);
  const lineStartIdx = beforeStart.lastIndexOf('\n') + 1;
  const afterEnd = text.substring(end);
  const lineEndIdx = end + (afterEnd.indexOf('\n') !== -1 ? afterEnd.indexOf('\n') : afterEnd.length);
  const lineContent = text.substring(lineStartIdx, lineEndIdx);

  let newLine = lineContent;
  switch (type) {
    case 'bold': {
      const m = lineContent.match(/^(\s*)\*\*(.*)\*\*(\s*)$/);
      if (m) newLine = m[1] + m[2] + m[3];
      else newLine = `**${lineContent.replace(/\*\*/g, '')}**`;
      break;
    }
    case 'italic': {
      const m = lineContent.match(/^(\s*)\*(.*)\*(\s*)$/);
      if (m) newLine = m[1] + m[2] + m[3];
      else newLine = `*${lineContent.replace(/\*/g, '')}*`;
      break;
    }
    case 'strike': {
      const m = lineContent.match(/^(\s*)~~(.*)~~(\s*)$/);
      if (m) newLine = m[1] + m[2] + m[3];
      else newLine = `~~${lineContent.replace(/~~/g, '')}~~`;
      break;
    }
    case 'list': {
      newLine = lineContent.startsWith('- ') ? lineContent.substring(2) : `- ${lineContent}`;
      break;
    }
    case 'quote': {
      newLine = lineContent.startsWith('> ') ? lineContent.substring(2) : `> ${lineContent}`;
      break;
    }
    default:
      return;
  }

  textarea.setRangeText(newLine, lineStartIdx, lineEndIdx, 'end');
  await updateContent();
  textarea.focus();
}

/**
 * 当前行或选区多行增加缩进（子级）
 * Tab 键效果；支持多行选区整体降一级
 */
export async function indentLine() {
  if (!textarea) return;
  pushUndoState();
  const start = textarea.selectionStart;
  const end = textarea.selectionEnd;
  const text = textarea.value;
  const allLines = text.split('\n');

  const startLineIdx = text.substring(0, start).split('\n').length - 1;
  const endLineIdx = text.substring(0, end).split('\n').length - 1;

  if (startLineIdx === endLineIdx) {
    const line = allLines[startLineIdx];
    if (line.trim().startsWith('- ') || line.trim().startsWith('* ')) {
      allLines[startLineIdx] = '  ' + line;
      textarea.value = allLines.join('\n');
      textarea.selectionStart = textarea.selectionEnd = start + 2;
      textarea.focus();
      await updateContent();
    }
    return;
  }

  for (let i = startLineIdx; i <= endLineIdx; i++) {
    const line = allLines[i];
    if (line.trim().startsWith('- ') || line.trim().startsWith('* ')) {
      allLines[i] = '  ' + line;
    }
  }
  textarea.value = allLines.join('\n');
  const numLines = endLineIdx - startLineIdx + 1;
  textarea.setSelectionRange(start + 2, end + 2 * numLines);
  textarea.focus();
  await updateContent();
}

/**
 * 当前行或选区多行减少缩进（母级）
 * Shift+Tab 效果；支持多行选区整体升一级
 */
export async function outdentLine() {
  if (!textarea) return;
  pushUndoState();
  const start = textarea.selectionStart;
  const end = textarea.selectionEnd;
  const text = textarea.value;
  const allLines = text.split('\n');

  const startLineIdx = text.substring(0, start).split('\n').length - 1;
  const endLineIdx = text.substring(0, end).split('\n').length - 1;

  if (startLineIdx === endLineIdx) {
    const line = allLines[startLineIdx];
    if (line.startsWith('  ')) {
      allLines[startLineIdx] = line.substring(2);
      textarea.value = allLines.join('\n');
      textarea.selectionStart = textarea.selectionEnd = Math.max(0, start - 2);
      textarea.focus();
      await updateContent();
    }
    return;
  }

  const originalLines = text.split('\n');
  let removed = 0;
  for (let i = startLineIdx; i <= endLineIdx; i++) {
    const line = allLines[i];
    if (line.startsWith('  ')) {
      allLines[i] = line.substring(2);
      removed += 2;
    }
  }
  textarea.value = allLines.join('\n');
  const firstHadSpaces = originalLines[startLineIdx].startsWith('  ');
  const newStart = firstHadSpaces ? Math.max(0, start - 2) : start;
  const newEnd = Math.max(newStart, end - removed);
  textarea.setSelectionRange(newStart, newEnd);
  textarea.focus();
  await updateContent();
}

/**
 * 同步内容到当前笔记并持久化
 */
// 防抖函数
function debounce(func, wait) {
  let timeout;
  return function() {
    const context = this;
    const args = arguments;
    clearTimeout(timeout);
    timeout = setTimeout(() => {
      func.apply(context, args);
    }, wait);
  };
}

// 防抖后的保存函数
const debouncedUpdateContent = debounce(async function() {
  const note = getCurrentNote();
  if (note && !note.parentId) {
    note.content = textarea.value;
    await persistNotes();
  }
}, 300);

export async function updateContent() {
  debouncedUpdateContent();
}

/**
 * 切换预览模式
 */
export function togglePreviewMode() {
  if (!previewArea || !textarea) return;
  state.previewOn = !state.previewOn;
  const showPreview = state.previewOn;
  previewArea.classList.toggle('hidden', !showPreview);
  textarea.classList.toggle('hidden', showPreview);
  if (showPreview) {
    previewArea.innerHTML = parseMarkdown(textarea.value);
  }
  document.getElementById('preview-btn')?.classList.toggle('active-icon', showPreview);
}

/**
 * 绑定键盘事件：Tab / Shift+Tab、Enter 续写列表
 */
export function bindTextEditorEvents() {
  if (!textarea) return;

  textarea.addEventListener('keydown', (e) => {
    if (e.ctrlKey && e.key === 'z') {
      if (popUndoState()) {
        e.preventDefault();
      }
      return;
    }
    if (e.key === 'Tab') {
      e.preventDefault();
      if (e.shiftKey) outdentLine();
      else indentLine();
      return;
    }
    if (e.key === 'Enter') {
      const start = textarea.selectionStart;
      const lines = textarea.value.substring(0, start).split('\n');
      const lastLine = lines[lines.length - 1];
      const trimmed = lastLine.trim();
      if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
        e.preventDefault();
        const indent = lastLine.match(/^(\s*)/)[1];
        textarea.setRangeText('\n' + indent + '- ', start, start, 'end');
        updateContent();
      }
    }
  });

  textarea.addEventListener('input', updateContent);
}

/**
 * 加载笔记内容到编辑器
 * @param {string} content
 */
export function loadContent(content) {
  if (textarea) textarea.value = content || '';
  if (!previewArea) return;

  const showPreview = state.previewOn;
  previewArea.classList.toggle('hidden', !showPreview);
  textarea.classList.toggle('hidden', showPreview);

  if (showPreview) {
    previewArea.innerHTML = parseMarkdown(content || '');
    document.getElementById('preview-btn')?.classList.add('active-icon');
  } else {
    document.getElementById('preview-btn')?.classList.remove('active-icon');
  }
}

/**
 * 行间距调节
 */
function applyLineHeight() {
  if (textarea) textarea.style.lineHeight = `${currentLineHeight}`;
  if (previewArea) previewArea.style.lineHeight = `${currentLineHeight}`;
}

export function increaseLineHeight() {
  currentLineHeight = Math.min(2.4, currentLineHeight + 0.1);
  applyLineHeight();
}

export function decreaseLineHeight() {
  currentLineHeight = Math.max(1.2, currentLineHeight - 0.1);
  applyLineHeight();
}
