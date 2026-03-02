/**
 * Supabase 客户端管理
 * 初始化 Supabase 客户端并提供认证和数据操作方法
 */

import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';

// 初始化 Supabase 客户端
const supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

/**
 * 检查用户是否已登录
 * @returns {Promise<boolean>} 是否已登录
 */
export async function isUserLoggedIn() {
  try {
    const { data, error } = await supabase.auth.getUser();
    if (error) {
      // 处理AuthSessionMissingError，这是正常的未登录状态
      if (error.name === 'AuthSessionMissingError' || error.message.includes('Auth session missing')) {
        return false;
      }
      console.error('检查登录状态失败:', error);
      return false;
    }
    return !!data.user;
  } catch (error) {
    console.error('检查登录状态异常:', error);
    return false;
  }
}

/**
 * 获取当前用户ID
 * @returns {Promise<string|null>} 用户ID
 */
export async function getCurrentUserId() {
  try {
    const { data, error } = await supabase.auth.getUser();
    if (error) {
      // 处理AuthSessionMissingError，这是正常的未登录状态
      if (error.name === 'AuthSessionMissingError' || error.message.includes('Auth session missing')) {
        return null;
      }
      console.error('获取用户ID失败:', error);
      return null;
    }
    return data.user?.id || null;
  } catch (error) {
    console.error('获取用户ID异常:', error);
    return null;
  }
}

/**
 * 用户登录
 * @param {string} email 邮箱
 * @param {string} password 密码
 * @returns {Promise<{success: boolean, error: string|null, user: object|null}>}
 */
export async function login(email, password) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    return { success: false, error: error.message, user: null };
  }
  return { success: true, error: null, user: data.user };
}

/**
 * 用户注册
 * @param {string} email 邮箱
 * @param {string} password 密码
 * @returns {Promise<{success: boolean, error: string|null, user: object|null}>}
 */
export async function register(email, password) {
  // 先尝试登录，检查用户是否已经存在
  const { error: loginError } = await supabase.auth.signInWithPassword({ email, password });
  
  // 如果登录成功，说明用户已经存在
  if (!loginError) {
    return { success: false, error: 'User already registered', user: null };
  }
  
  // 如果登录失败是因为用户不存在，那么继续注册
  if (loginError.message.includes('user not found') || loginError.message.includes('用户不存在')) {
    const { data, error } = await supabase.auth.signUp({
      email, 
      password,
      options: {
        redirectTo: `${window.location.origin}?type=signup`
      }
    });
    
    if (error) {
      return { success: false, error: error.message, user: null };
    }
    
    return { success: true, error: null, user: data.user };
  }
  
  // 其他登录错误
  return { success: false, error: loginError.message, user: null };
}

/**
 * 用户登出
 * @returns {Promise<{success: boolean, error: string|null}>}
 */
export async function logout() {
  const { error } = await supabase.auth.signOut();
  if (error) {
    return { success: false, error: error.message };
  }
  return { success: true, error: null };
}

/**
 * 忘记密码，发送重置密码邮件
 * @param {string} email 邮箱
 * @returns {Promise<{success: boolean, error: string|null}>}
 */
export async function resetPassword(email) {
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${window.location.origin}?type=recovery`
  });
  if (error) {
    return { success: false, error: error.message };
  }
  return { success: true, error: null };
}

export default supabase;