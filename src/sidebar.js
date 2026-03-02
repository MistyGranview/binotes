/**
 * 左侧管理栏逻辑
 * 新建笔记、选择模式、删除、导出、笔记本列表、分页
 */

import { state, getPagedNotes, persistNotes } from './state.js';
import { showChoiceDialog, closeDialog } from './dialogs.js';
import { exportSelected } from './export.js';

/** 笔记本列表 DOM */
const noteListEl = document.getElementById('note-list');
/** 页码显示 DOM */
const pageInfoEl = document.getElementById('page-info');

/**
 * 渲染笔记本列表
 * 按层级缩进显示，支持选择模式下的多选
 */
export function renderNoteList() {
  if (!noteListEl) return;

  const { items, totalPages, currentPage } = getPagedNotes();
  state.currentPage = currentPage;

  if (pageInfoEl) pageInfoEl.textContent = `${currentPage} / ${totalPages}`;

  noteListEl.innerHTML = '';
  items.forEach((note) => {
    const div = document.createElement('div');
    const isActive = note.id === state.currentNoteId;
    const isSelected = state.selectedIds.has(note.id);
    const indent = note.parentId ? '28px' : '10px';

    div.className = `flex items-center mx-2 p-2.5 rounded-xl cursor-pointer transition-colors ${
      isActive ? 'bg-white shadow-sm' : 'hover:bg-white/20'
    }`;
    div.style.marginLeft = indent;
    div.onclick = () => (state.isSelectMode ? toggleSelect(note.id) : loadNote(note.id));

    let html = '';
    if (state.isSelectMode) {
      html += `<input type="checkbox" class="mr-2" ${isSelected ? 'checked' : ''}>`;
    }
    html += `<i data-lucide="${note.parentId ? 'pencil-line' : 'file-text'}" class="w-4 h-4 mr-2 opacity-60"></i>`;
    html += `<span class="truncate text-sm font-medium">${escapeHtml(note.title || '未命名')}</span>`;
    div.innerHTML = html;
    noteListEl.appendChild(div);
  });

  if (window.lucide && typeof window.lucide.createIcons === 'function') {
    window.lucide.createIcons();
  }
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

/** 加载指定笔记（由 main 注入，避免循环依赖） */
let loadNote = () => {};
export function setLoadNote(fn) {
  loadNote = fn;
}

/** 切换选择模式 */
export function toggleSelectMode() {
  state.isSelectMode = !state.isSelectMode;
  state.selectedIds.clear();
  document.getElementById('btn-select')?.classList.toggle('active-icon', state.isSelectMode);
  renderNoteList();
}

/** 切换单条笔记的勾选状态 */
function toggleSelect(id) {
  if (state.selectedIds.has(id)) state.selectedIds.delete(id);
  else state.selectedIds.add(id);
  renderNoteList();
}

/** 新建笔记 */
export function createNewNote() {
  const note = {
    id: Date.now(),
    title: '新笔记',
    content: '',
    hwData: null,
    parentId: null,
  };
  state.notes.push(note);
  persistNotes();
  state.currentNoteId = note.id;
  state.currentPage = Math.ceil(getPagedNotes().totalPages); // 跳到最后页
  renderNoteList();
  if (typeof window.onNoteChange === 'function') window.onNoteChange(note.id);
}

/** 切换页码 */
export function changePage(delta) {
  const { totalPages } = getPagedNotes();
  state.currentPage = Math.max(1, Math.min(totalPages, state.currentPage + delta));
  renderNoteList();
}

/** 批量删除或删除当前高亮笔记 */
export async function deleteSelected() {
  const ids = state.isSelectMode ? state.selectedIds : new Set([state.currentNoteId]);
  if (ids.size === 0) return;
  const choice = await showChoiceDialog('确认删除', `确定永久删除选中的 ${ids.size} 条笔记？`, ['确定', '取消']);
  if (choice !== '确定') return;

  state.notes = state.notes.filter((n) => !ids.has(n.id) && !ids.has(n.parentId));
  state.selectedIds.clear();
  state.isSelectMode = false;
  document.getElementById('btn-select')?.classList.remove('active-icon');

  if (state.notes.length === 0) {
    createNewNote();
  } else {
    state.currentNoteId = state.notes[0].id;
    if (typeof window.onNoteChange === 'function') window.onNoteChange(state.currentNoteId);
  }
  persistNotes();
  renderNoteList();
}

/** 导出选中或当前笔记 */
export async function exportSelectedNotes() {
  await exportSelected();
}
