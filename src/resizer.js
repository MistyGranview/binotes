/**
 * 左右区域宽度调整
 * PC：可拖动调整；移动端：侧边栏为上层图层覆盖
 */

import { state } from './state.js';
import { SIDEBAR_MIN_WIDTH, SIDEBAR_MAX_WIDTH, SIDEBAR_DEFAULT_WIDTH, MOBILE_BREAKPOINT } from './config.js';

const sidebar = document.getElementById('sidebar');
const resizer = document.getElementById('resizer');

/**
 * 是否处于移动端布局
 */
export function isMobile() {
  return window.innerWidth < MOBILE_BREAKPOINT;
}

/**
 * 初始化拖拽调整宽度和触摸滑动
 */
export function initResizer() {
  if (!resizer || !sidebar) return;

  let isResizing = false;
  let touchStartX = 0;
  let touchStartY = 0;

  // 鼠标拖拽调整（PC端）
  resizer.addEventListener('mousedown', (e) => {
    e.preventDefault();
    if (isMobile()) return; // 移动端不显示/使用拖拽
    isResizing = true;
    document.body.style.cursor = 'col-resize';
  });

  window.addEventListener('mousemove', (e) => {
    if (!isResizing || state.isSidebarHidden || isMobile()) return;
    requestAnimationFrame(() => {
      const w = Math.max(SIDEBAR_MIN_WIDTH, Math.min(SIDEBAR_MAX_WIDTH, e.clientX));
      sidebar.style.transition = 'none';
      sidebar.style.width = w + 'px';
    });
  });

  window.addEventListener('mouseup', () => {
    isResizing = false;
    document.body.style.cursor = '';
    if (sidebar) sidebar.style.transition = 'width 0.3s cubic-bezier(0.4, 0, 0.2, 1)';
  });

  // 触摸拖拽调整（触屏设备）
  resizer.addEventListener('touchstart', (e) => {
    e.preventDefault();
    if (isMobile()) return; // 移动端不显示/使用拖拽
    isResizing = true;
  });

  window.addEventListener('touchmove', (e) => {
    if (!isResizing || state.isSidebarHidden || isMobile()) return;
    e.preventDefault();
    requestAnimationFrame(() => {
      const w = Math.max(SIDEBAR_MIN_WIDTH, Math.min(SIDEBAR_MAX_WIDTH, e.touches[0].clientX));
      sidebar.style.transition = 'none';
      sidebar.style.width = w + 'px';
    });
  });

  window.addEventListener('touchend', () => {
    isResizing = false;
    if (sidebar) sidebar.style.transition = 'width 0.3s cubic-bezier(0.4, 0, 0.2, 1)';
  });

  // 触摸滑动（移动端）
  sidebar.addEventListener('touchstart', (e) => {
    if (!isMobile() || state.isSidebarHidden) return;
    touchStartX = e.touches[0].clientX;
    touchStartY = e.touches[0].clientY;
  });

  sidebar.addEventListener('touchmove', (e) => {
    if (!isMobile() || state.isSidebarHidden) return;
    
    const touchEndX = e.touches[0].clientX;
    const touchEndY = e.touches[0].clientY;
    const deltaX = touchEndX - touchStartX;
    const deltaY = touchEndY - touchStartY;

    // 确保是水平滑动
    if (Math.abs(deltaX) > Math.abs(deltaY)) {
      e.preventDefault();
      // 向左滑动超过50px时隐藏侧边栏
      if (deltaX < -50) {
        state.isSidebarHidden = true;
        sidebar.classList.add('sidebar-hidden');
        sidebar.style.width = '0';
        document.getElementById('moon-toggle')?.classList.add('active-icon');
      }
    }
  });
}

/**
 * 切换侧边栏显示/隐藏（关灯模式）
 */
export function toggleSidebarVisibility() {
  state.isSidebarHidden = !state.isSidebarHidden;
  if (sidebar) {
    if (state.isSidebarHidden) {
      sidebar.classList.add('sidebar-hidden');
      sidebar.style.width = '0';
    } else {
      sidebar.classList.remove('sidebar-hidden');
      sidebar.style.width = isMobile() ? '100%' : SIDEBAR_DEFAULT_WIDTH + 'px';
    }
  }
  document.getElementById('moon-toggle')?.classList.toggle('active-icon', state.isSidebarHidden);
}

/**
 * 响应窗口大小变化（移动端切换布局）
 */
export function handleResize() {
  if (isMobile()) {
    if (sidebar) {
      sidebar.classList.add('mobile-overlay');
      sidebar.classList.add('sidebar-hidden');
      sidebar.style.width = '0';
    }
    if (resizer) {
      resizer.classList.add('hidden');
    }
    // 移动端默认隐藏侧边栏
    state.isSidebarHidden = true;
  } else {
    if (sidebar) {
      sidebar.classList.remove('mobile-overlay');
      sidebar.classList.remove('sidebar-hidden');
      sidebar.style.width = SIDEBAR_DEFAULT_WIDTH + 'px';
    }
    if (resizer) {
      resizer.classList.remove('hidden');
    }
    // 非移动端默认显示侧边栏
    state.isSidebarHidden = false;
  }
}
