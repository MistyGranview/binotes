/**
 * 全局状态管理
 * 集中管理应用状态，便于各模块共享和调试
 */

import { loadNotes, saveNotes } from './storage.js';
import { PAGE_SIZE } from './config.js';

// --- 核心状态 ---
export const state = {
  /** 所有笔记数据 */
  notes: [],
  /** 当前选中的笔记 ID */
  currentNoteId: null,
  /** 笔记本列表当前页码 */
  currentPage: 1,
  /** 手写模式下的当前画布页索引 */
  currentHwPageIdx: 0,
  /** 侧边栏是否隐藏（关灯模式） */
  isSidebarHidden: false,
  /** 是否处于多选模式 */
  isSelectMode: false,
  /** 已勾选的笔记 ID 集合 */
  selectedIds: new Set(),
  /** 手写模式：pen | eraser */
  hwBrushMode: 'pen',
  /** 文本编辑：当前是否处于预览模式 */
  previewOn: false,
  /** 用户登录状态 */
  isLoggedIn: false,
};

/**
 * 初始化状态：从存储加载
 */
export async function initState() {
  try {
    state.notes = await loadNotes();
    if (state.notes.length === 0) {
      state.notes = [{ id: Date.now(), title: '新笔记', content: '', hwData: null, parentId: null }];
      await saveNotes(state.notes);
    }
    state.currentNoteId = state.notes[0].id;
  } catch (error) {
    console.error('初始化状态失败:', error);
    // 失败时使用默认笔记
    state.notes = [{ id: Date.now(), title: '新笔记', content: '', hwData: null, parentId: null }];
    state.currentNoteId = state.notes[0].id;
  }
}

/**
 * 持久化当前笔记数据
 */
export async function persistNotes() {
  try {
    await saveNotes(state.notes);
  } catch (error) {
    console.error('持久化笔记失败:', error);
  }
}

/**
 * 获取当前笔记对象
 */
export function getCurrentNote() {
  return state.notes.find((n) => n.id === state.currentNoteId);
}

/**
 * 获取扁平化的笔记列表（父笔记 + 子手写笔记，按层级排序）
 */
export function getFlatNoteList() {
  const flat = [];
  state.notes
    .filter((n) => !n.parentId)
    .forEach((p) => {
      flat.push(p);
      state.notes.filter((c) => c.parentId === p.id).forEach((c) => flat.push(c));
    });
  return flat;
}

/**
 * 获取分页后的笔记列表
 */
export function getPagedNotes() {
  const flat = getFlatNoteList();
  const totalPages = Math.max(1, Math.ceil(flat.length / PAGE_SIZE));
  const start = (state.currentPage - 1) * PAGE_SIZE;
  return {
    items: flat.slice(start, start + PAGE_SIZE),
    totalPages,
    currentPage: Math.min(state.currentPage, totalPages),
  };
}
