/**
 * 数据存储抽象层
 * 当前使用 localStorage，未来可替换为 API 调用实现多设备同步
 * 所有数据读写均通过此模块，便于迁移到在线版本
 */

import { STORAGE_KEY, NOTES_TABLE } from './config.js';
import supabase, { isUserLoggedIn, getCurrentUserId } from './supabase.js';

/**
 * 获取所有笔记数据
 * @returns {Promise<Array>} 笔记数组
 */
export async function loadNotes() {
  try {
    const loggedIn = await isUserLoggedIn();
    
    if (loggedIn) {
      const userId = await getCurrentUserId();
      if (!userId) {
        console.error('获取用户ID失败');
        return loadLocalNotes();
      }
      
      // 使用 Supabase 获取数据，添加用户ID过滤
      const { data, error } = await supabase
        .from(NOTES_TABLE)
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false });
      
      if (error) {
        console.error('从 Supabase 加载失败:', error);
        // 失败时回退到本地存储
        return loadLocalNotes();
      }
      
      return data.length > 0 ? data : getDefaultNotes();
    } else {
      // 未登录时使用本地存储
      return loadLocalNotes();
    }
  } catch (error) {
    console.error('加载笔记失败:', error);
    return getDefaultNotes();
  }
}

/**
 * 保存所有笔记到存储
 * @param {Array} notes 笔记数组
 * @returns {Promise<boolean>} 是否保存成功
 */
export async function saveNotes(notes) {
  try {
    const loggedIn = await isUserLoggedIn();
    
    if (loggedIn) {
      const userId = await getCurrentUserId();
      if (!userId) {
        console.error('获取用户ID失败');
        return saveLocalNotes(notes);
      }
      
      // 使用 Supabase 保存数据
      // 首先删除所有现有笔记，添加用户ID过滤
      const { error: deleteError } = await supabase
        .from(NOTES_TABLE)
        .delete()
        .eq('user_id', userId);
      
      if (deleteError) {
        console.error('删除现有笔记失败:', deleteError);
        // 失败时回退到本地存储
        return saveLocalNotes(notes);
      }
      
      // 然后插入所有笔记，添加user_id字段
      const { error: insertError } = await supabase
        .from(NOTES_TABLE)
        .insert(notes.map(note => ({
          ...note,
          user_id: userId,
          created_at: note.created_at || new Date().toISOString(),
          updated_at: new Date().toISOString()
        })));
      
      if (insertError) {
        console.error('插入笔记失败:', insertError);
        // 失败时回退到本地存储
        return saveLocalNotes(notes);
      }
      
      return true;
    } else {
      // 未登录时使用本地存储
      return saveLocalNotes(notes);
    }
  } catch (error) {
    console.error('保存笔记失败:', error);
    // 异常时回退到本地存储
    return saveLocalNotes(notes);
  }
}

/**
 * 从本地存储加载笔记
 * @returns {Array} 笔记数组
 */
function loadLocalNotes() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return getDefaultNotes();
    const data = JSON.parse(raw);
    return Array.isArray(data) ? data : getDefaultNotes();
  } catch {
    return getDefaultNotes();
  }
}

/**
 * 保存笔记到本地存储
 * @param {Array} notes 笔记数组
 * @returns {boolean} 是否保存成功
 */
function saveLocalNotes(notes) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
    return true;
  } catch (e) {
    console.error('保存到本地存储失败:', e);
    return false;
  }
}

/**
 * 默认初始笔记（首次使用时）
 */
function getDefaultNotes() {
  return [
    {
      id: 1,
      title: '欢迎使用',
      content: '# 你的笔记\n- 试试点击上方图标格式化\n- 点击铅笔开启分页手写',
      hwData: null,
      parentId: null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    },
  ];
}

/**
 * 在线版本数据同步接口
 * 使用 Supabase 进行数据操作
 */
export const storageAdapter = {
  load: loadNotes,
  save: saveNotes,
};
