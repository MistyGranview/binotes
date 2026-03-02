/**
 * 应用入口
 * 初始化各模块、绑定事件、加载初始笔记
 */

import { initState, state, getCurrentNote, persistNotes } from './state.js';
import { closeDialog } from './dialogs.js';
import { renderNoteList, createNewNote, changePage, toggleSelectMode, deleteSelected, exportSelectedNotes, setLoadNote } from './sidebar.js';
import { applyStyle, indentLine, outdentLine, togglePreviewMode, loadContent, bindTextEditorEvents, increaseLineHeight, decreaseLineHeight } from './textEditor.js';
import { loadNotes } from './storage.js';
import {
  initCanvas,
  drawHwData,
  updateHwUI,
  addHwPage,
  deleteHwPage,
  switchHwPage,
  clearCanvas,
  setHwBrush,
  syncStroke,
  exportCanvas,
  toggleDrawingMode,
} from './handwriting.js';
import { initResizer, toggleSidebarVisibility, handleResize, isMobile } from './resizer.js';
import { initAuth, updateAuthUI, showForgotPasswordDialog } from './auth.js';

// --- 将 closeDialog 暴露给 HTML 内联事件 ---
window.closeDialog = closeDialog;
// --- 将 showForgotPasswordDialog 暴露给 HTML 内联事件 ---
window.showForgotPasswordDialog = showForgotPasswordDialog;

// --- 侧边栏按钮事件（通过 data 属性或全局绑定）---
window.createNewNote = createNewNote;
window.changePage = changePage;
window.toggleSelectMode = toggleSelectMode;
window.deleteSelected = deleteSelected;
window.exportSelected = exportSelectedNotes;

// --- 文本编辑 ---
window.applyStyle = async function(type) {
  await applyStyle(type);
};
window.indentLine = async function() {
  await indentLine();
};
window.outdentLine = async function() {
  await outdentLine();
};
window.togglePreviewMode = togglePreviewMode;
window.increaseLineHeight = increaseLineHeight;
window.decreaseLineHeight = decreaseLineHeight;

// --- 数据加载 ---
window.loadNotes = loadNotes;

// --- 双击右侧空白部分隐藏左侧管理栏 ---
document.addEventListener('DOMContentLoaded', function() {
  const editorContainer = document.getElementById('editor-container');
  if (editorContainer) {
    editorContainer.addEventListener('dblclick', function(e) {
      // 检查点击的是否是空白区域
      if (e.target === editorContainer || e.target === document.body) {
        // 检查左侧管理栏是否占据屏幕大于50%
        const sidebar = document.getElementById('sidebar');
        if (sidebar) {
          const sidebarWidth = sidebar.offsetWidth;
          const windowWidth = window.innerWidth;
          if (sidebarWidth > windowWidth * 0.5) {
            // 隐藏左侧管理栏
            toggleSidebarVisibility();
          }
        }
      }
    });
  }
});

// --- 手写 ---
window.addHwPage = addHwPage;
window.deleteHwPage = deleteHwPage;
window.switchHwPage = switchHwPage;
window.clearCanvas = clearCanvas;
window.setHwBrush = setHwBrush;
window.syncStroke = (v) => syncStroke(v);
window.exportCanvas = exportCanvas;
window.toggleDrawingMode = toggleDrawingMode;

// --- 关灯模式、手写切换 ---
window.toggleSidebarVisibility = toggleSidebarVisibility;
window.toggleHandwriting = toggleHandwriting;

/**
 * 加载指定笔记到编辑区
 */
function loadNote(id) {
  const note = state.notes.find((n) => n.id === id);
  if (!note) return;

  state.currentNoteId = id;
  const isHw = !!note.parentId;

  // 切换文本/手写区域
  const hwContainer = document.getElementById('handwriting-canvas-container');
  const textArea = document.getElementById('text-editor-area');
  const hwToolbar = document.getElementById('hw-toolbar');
  const textToolbar = document.getElementById('text-toolbar');
  const hwToggleBtn = document.getElementById('hw-toggle-btn');

  hwContainer.style.display = isHw ? 'block' : 'none';
  textArea.style.display = isHw ? 'none' : 'flex';
  hwToolbar?.classList.toggle('hidden', !isHw);
  textToolbar?.classList.toggle('hidden', isHw);
  hwToggleBtn?.classList.toggle('active-icon', isHw);

  document.getElementById('note-title').value = note.title;

  if (isHw) {
    if (note.hwData && !Array.isArray(note.hwData)) {
      note.hwData = [note.hwData];
    } else if (!note.hwData) {
      note.hwData = [null];
    }
    state.currentHwPageIdx = 0;
    updateHwUI();
    drawHwData(note.hwData[state.currentHwPageIdx]);
  } else {
    loadContent(note.content);
  }

  renderNoteList();
}

/**
 * 切换手写/文本模式
 */
async function toggleHandwriting() {
  const note = getCurrentNote();
  if (!note) return;

  if (!note.parentId) {
    // 进入手写：检查是否已经存在手写笔记
    const existingHwNote = state.notes.find(n => n.parentId === note.id);
    if (existingHwNote) {
      // 已存在手写笔记，直接切换到该笔记
      state.currentNoteId = existingHwNote.id;
      loadNote(existingHwNote.id);
    } else {
      // 不存在手写笔记，创建一个新的
      const subId = Date.now();
      const subNote = {
        id: subId,
        title: '手写: ' + note.title,
        content: '',
        hwData: [null],
        parentId: note.id,
      };
      state.notes.push(subNote);
      await persistNotes();
      state.currentNoteId = subId;
      loadNote(subId);
    }
  } else {
    // 退出到父笔记
    loadNote(note.parentId);
  }
}

/**
 * 同步标题到当前笔记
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

// 防抖后的标题保存函数
const debouncedSyncTitleToNote = debounce(async function(value) {
  const note = getCurrentNote();
  if (note) {
    note.title = value;
    await persistNotes();
    renderNoteList();
  }
}, 300);

async function syncTitleToNote(value) {
  debouncedSyncTitleToNote(value);
}

// 覆盖 syncTitle
window.syncTitle = (v) => syncTitleToNote(v);

// --- 初始化 ---
setLoadNote(loadNote);
window.onNoteChange = loadNote; // 侧边栏切换笔记时更新编辑区

// 异步初始化
async function initializeApp() {
  await initState();
  await initAuth();
  initCanvas();
  bindTextEditorEvents();
  initResizer();
  
  // 更新认证UI
  updateAuthUI();
  
  // 缩进按钮
  document.getElementById('btn-indent')?.addEventListener('click', indentLine);
  document.getElementById('btn-outdent')?.addEventListener('click', outdentLine);
  
  // 加载初始笔记
  loadNote(state.currentNoteId);
}

initializeApp();

// 响应窗口大小
window.addEventListener('resize', handleResize);
handleResize();

// 页面关闭前保存数据
window.addEventListener('beforeunload', async function(e) {
  try {
    await persistNotes();
  } catch (error) {
    console.error('页面关闭前保存数据失败:', error);
  }
});

// Lucide 图标（UMD 脚本会挂到 window.lucide）
if (window.lucide && typeof window.lucide.createIcons === 'function') {
  window.lucide.createIcons();
}
