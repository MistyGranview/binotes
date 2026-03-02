/**
 * 用户认证管理
 * 处理登录、注册、登出等认证操作
 */

import supabase, { login, register, logout, isUserLoggedIn, resetPassword } from './supabase.js';
import { state } from './state.js';

/**
 * 初始化认证状态
 */
export async function initAuth() {
  try {
    // 检查是否有认证回调参数
    const urlParams = new URLSearchParams(window.location.search);
    const code = urlParams.get('code');
    const error = urlParams.get('error');
    const type = urlParams.get('type');
    
    if (code && !error) {
      // 有认证回调参数，处理认证状态
      const { error: authError } = await supabase.auth.exchangeCodeForSession(code);
      if (authError) {
        console.error('处理认证回调失败:', authError);
        alert('认证失败，请稍后重试');
      } else {
        // 认证成功，显示相应的提示
        if (type === 'recovery') {
          alert('重置成功！');
        } else {
          alert('注册成功！');
        }
      }
      // 重定向到首页
      window.location.href = window.location.origin;
    } else if (error) {
      // 认证失败
      console.error('认证失败:', error);
      alert('认证失败，请稍后重试');
      // 重定向到首页
      window.location.href = window.location.origin;
    }
    
    const loggedIn = await isUserLoggedIn();
    state.isLoggedIn = loggedIn;
    
    // 监听认证状态变化
    supabase.auth.onAuthStateChange((event, session) => {
      state.isLoggedIn = !!session?.user;
      updateAuthUI();
    });
  } catch (error) {
    console.error('初始化认证状态失败:', error);
  }
}

/**
 * 更新认证相关UI
 */
export function updateAuthUI() {
  const authButton = document.getElementById('auth-button');
  if (authButton) {
    if (state.isLoggedIn) {
      authButton.innerHTML = '<i data-lucide="log-out" class="w-4 h-4"></i> 登出';
      authButton.onclick = handleLogout;
    } else {
      authButton.innerHTML = '<i data-lucide="user" class="w-4 h-4"></i> 登录/注册';
      authButton.onclick = showAuthDialog;
    }
    // 重新渲染图标
    if (window.lucide && typeof window.lucide.createIcons === 'function') {
      window.lucide.createIcons();
    }
  }
}

/**
 * 显示登录/注册对话框
 */
export function showAuthDialog() {
  const dialogOverlay = document.getElementById('custom-dialog-overlay');
  const dialogTitle = document.getElementById('dialog-title');
  const dialogMsg = document.getElementById('dialog-msg');
  const dialogButtons = document.getElementById('dialog-buttons');
  
  if (!dialogOverlay || !dialogTitle || !dialogMsg || !dialogButtons) return;
  
  // 设置对话框内容
  dialogTitle.textContent = '登录/注册';
  dialogMsg.innerHTML = `
    <div class="space-y-4">
      <div>
        <label class="block text-sm font-medium text-gray-700 mb-1">邮箱</label>
        <input type="email" id="auth-email" class="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500" placeholder="请输入邮箱">
      </div>
      <div>
        <label class="block text-sm font-medium text-gray-700 mb-1">密码</label>
        <input type="password" id="auth-password" class="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500" placeholder="请输入密码">
      </div>
      <div class="flex items-center">
        <input type="checkbox" id="auth-register" class="mr-2">
        <label for="auth-register" class="text-sm text-gray-600">注册新账户</label>
      </div>
      <div class="text-right">
        <button onclick="showForgotPasswordDialog()" class="text-sm text-blue-600 hover:underline">忘记密码？</button>
      </div>
    </div>
  `;
  
  // 清空按钮并添加新按钮
  dialogButtons.innerHTML = '';
  
  const submitButton = document.createElement('button');
  submitButton.className = 'px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors';
  submitButton.textContent = '提交';
  submitButton.onclick = handleAuthSubmit;
  dialogButtons.appendChild(submitButton);
  
  // 显示对话框
  dialogOverlay.style.display = 'flex';
}

/**
 * 处理认证提交
 */
async function handleAuthSubmit() {
  const email = document.getElementById('auth-email')?.value;
  const password = document.getElementById('auth-password')?.value;
  const isRegister = document.getElementById('auth-register')?.checked;
  
  if (!email || !password) {
    alert('请输入邮箱和密码');
    return;
  }
  
  try {
    let result;
    if (isRegister) {
      result = await register(email, password);
    } else {
      result = await login(email, password);
    }
    
    if (result.success) {
      closeDialog(null);
      alert(isRegister ? '注册成功！' : '登录成功！');
      // 登录成功后重新加载笔记数据
      if (window.loadNotes) {
        window.loadNotes();
      }
    } else {
      // 检查是否是账号已注册的错误
      if (result.error.includes('already registered') || result.error.includes('已注册')) {
        alert('账号已注册');
      } else if (result.error.includes('rate limit') || result.error.includes('速率限制')) {
        // 处理邮件发送速率限制错误
        alert('邮件发送过于频繁，请稍后再尝试');
      } else {
        alert(`操作失败：${result.error}`);
      }
    }
  } catch (error) {
    console.error('认证失败:', error);
    alert('认证失败，请稍后重试');
  }
}

/**
 * 处理登出
 */
async function handleLogout() {
  try {
    const result = await logout();
    if (result.success) {
      alert('登出成功！');
    } else {
      alert(`登出失败：${result.error}`);
    }
  } catch (error) {
    console.error('登出失败:', error);
    alert('登出失败，请稍后重试');
  }
}

/**
 * 显示忘记密码对话框
 */
export function showForgotPasswordDialog() {
  const dialogOverlay = document.getElementById('custom-dialog-overlay');
  const dialogTitle = document.getElementById('dialog-title');
  const dialogMsg = document.getElementById('dialog-msg');
  const dialogButtons = document.getElementById('dialog-buttons');
  
  if (!dialogOverlay || !dialogTitle || !dialogMsg || !dialogButtons) return;
  
  // 设置对话框内容
  dialogTitle.textContent = '忘记密码';
  dialogMsg.innerHTML = `
    <div class="space-y-4">
      <p class="text-sm text-gray-600">请输入您的邮箱地址，我们将发送重置密码的链接到您的邮箱。</p>
      <div>
        <label class="block text-sm font-medium text-gray-700 mb-1">邮箱</label>
        <input type="email" id="forgot-email" class="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500" placeholder="请输入邮箱">
      </div>
    </div>
  `;
  
  // 清空按钮并添加新按钮
  dialogButtons.innerHTML = '';
  
  const submitButton = document.createElement('button');
  submitButton.className = 'px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors';
  submitButton.textContent = '发送重置链接';
  submitButton.onclick = handleForgotPasswordSubmit;
  dialogButtons.appendChild(submitButton);
  
  // 显示对话框
  dialogOverlay.style.display = 'flex';
}

/**
 * 处理忘记密码提交
 */
async function handleForgotPasswordSubmit() {
  const email = document.getElementById('forgot-email')?.value;
  
  if (!email) {
    alert('请输入邮箱地址');
    return;
  }
  
  try {
    const result = await resetPassword(email);
    if (result.success) {
      closeDialog();
      alert('重置密码链接已发送到您的邮箱，请查收！');
    } else {
      // 处理邮件发送速率限制错误
      if (result.error.includes('rate limit') || result.error.includes('速率限制')) {
        alert('邮件发送过于频繁，请稍后再尝试');
      } else {
        alert(`操作失败：${result.error}`);
      }
    }
  } catch (error) {
    console.error('发送重置密码链接失败:', error);
    alert('发送重置密码链接失败，请稍后重试');
  }
}

/**
 * 关闭对话框
 */
function closeDialog() {
  const dialogOverlay = document.getElementById('custom-dialog-overlay');
  if (dialogOverlay) {
    dialogOverlay.style.display = 'none';
  }
}
