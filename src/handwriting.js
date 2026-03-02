/**
 * 手写编辑模式
 * 画布、钢笔/橡皮、粗细、分页
 * 支持压力感应（Pointer Events）
 */

import { state, getCurrentNote, persistNotes } from './state.js';
import { showChoiceDialog } from './dialogs.js';
import { safeFileName, downloadFile, processImageBlob } from './utils.js';
import { CANVAS_WIDTH, CANVAS_HEIGHT } from './config.js';

const canvas = document.getElementById('hw-canvas');
const ctx = canvas?.getContext('2d');

// 绘制状态
let drawing = false;
// 用于曲线平滑的点数组
let points = [];
// 最大点数，用于控制平滑程度
const MAX_POINTS = 4;
// 平滑系数
const SMOOTHING_FACTOR = 0.9;

// 画布滚动状态
let isScrolling = false;
let lastTouchY = 0;
let canvasScrollTop = 0;
// 滚动速度和惯性
let lastTimestamp = 0;
let velocity = 0;
let isInertiaActive = false;
// 滚动惯性参数
const INERTIA_FACTOR = 20;
const INERTIA_DECAY = 0.8;
// 触摸类型
let currentPointerType = null;
// 绘图模式
let drawingMode = true;

/**
 * 初始化画布
 */
export function initCanvas() {
  if (!canvas || !ctx) return;
  
  // 提高画布分辨率，减少锯齿
  const dpr = window.devicePixelRatio || 1;
  canvas.width = CANVAS_WIDTH * dpr;
  canvas.height = CANVAS_HEIGHT * dpr;
  
  // 通过CSS缩放回原来的大小
  canvas.style.width = CANVAS_WIDTH + 'px';
  canvas.style.height = CANVAS_HEIGHT + 'px';
  
  // 调整上下文的缩放因子
  ctx.scale(dpr, dpr);
  
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // 关闭抗锯齿设置，提高绘制速度
  ctx.imageSmoothingEnabled = false;

  bindCanvasEvents();
}

/**
 * 获取画布坐标（支持鼠标和触摸）
 */
function getPoint(e) {
  // 缓存canvas的边界矩形，减少DOM操作
  if (!canvas._boundingRect) {
    canvas._boundingRect = canvas.getBoundingClientRect();
  }
  const r = canvas._boundingRect;
  const clientX = e.clientX ?? e.touches?.[0]?.clientX ?? 0;
  const clientY = e.clientY ?? e.touches?.[0]?.clientY ?? 0;
  // 缓存缩放比例，减少计算
  if (!canvas._scaleX) {
    canvas._scaleX = CANVAS_WIDTH / r.width;
    canvas._scaleY = CANVAS_HEIGHT / r.height;
  }
  return {
    x: (clientX - r.left) * canvas._scaleX,
    y: (clientY - r.top) * canvas._scaleY,
    pressure: e.pressure ?? (e.touches?.[0]?.pressure ?? 0.5),
  };
}

/**
 * 平滑点数组，减少抖动
 */
function smoothPoints(points) {
  if (points.length < 3) return points;
  
  const smoothed = [];
  
  // 应用适度的平滑算法，提高轨迹灵敏度
  for (let i = 0; i < points.length; i++) {
    if (i === 0 || i === points.length - 1) {
      // 保留第一个和最后一个点
      smoothed.push(points[i]);
    } else {
      // 对中间点应用平滑，使用更大的权重给当前点
      const prev = points[i - 1];
      const current = points[i];
      const next = points[i + 1];
      
      // 给当前点更大的权重，提高灵敏度
      const weightPrev = 0.1;
      const weightCurrent = 0.8;
      const weightNext = 0.1;
      
      smoothed.push({
        x: prev.x * weightPrev + current.x * weightCurrent + next.x * weightNext,
        y: prev.y * weightPrev + current.y * weightCurrent + next.y * weightNext,
        pressure: prev.pressure * weightPrev + current.pressure * weightCurrent + next.pressure * weightNext
      });
    }
  }
  
  // 移除双重平滑，提高灵敏度
  return smoothed;
}

/**
 * 应用滚动惯性
 */
function applyInertia() {
  if (Math.abs(velocity) > 0.1) {
    const container = document.getElementById('handwriting-canvas-container');
    if (container) {
      container.scrollTop += velocity * INERTIA_FACTOR;
    }
    velocity *= INERTIA_DECAY; // 衰减速度
    requestAnimationFrame(applyInertia);
  } else {
    isInertiaActive = false;
  }
}

/**
 * 获取笔刷粗细（支持压力感应）
 * 小号时限制最大 15，避免过粗
 */
function getStrokeWidth(basePressure = 0.5) {
  const strokeNum = document.getElementById('stroke-num');
  let base = 3;
  if (strokeNum && strokeNum.value !== '') {
    base = parseInt(strokeNum.value, 10);
  }
  // 确保值在 1-15 之间
  const clampedBase = Math.max(1, Math.min(15, isNaN(base) ? 3 : base));
  // 压力影响：0.2~2.5 倍，增加压力感应的差异度
  const factor = 0.2 + (basePressure * 2.3);
  return Math.max(1, Math.min(15, clampedBase * factor));
}

function bindCanvasEvents() {
  if (!canvas) return;

  const onPointerDown = (e) => {
    // 阻止默认行为，防止画布移动和长按选择
    e.preventDefault();
    
    // 快速检查：如果不在绘图模式，直接返回
    if (!drawingMode) return;
    
    // 停止惯性滚动
    if (isInertiaActive) {
      velocity = 0;
      isInertiaActive = false;
    }
    
    // 记录当前触摸类型
    currentPointerType = e.pointerType;
    
    // 防误触逻辑：只处理手写笔和鼠标输入，或者有足够压力的输入
    // 手写笔通常有压力值，而手指触摸通常压力值较低
    const pressure = e.pressure || 0;
    const isPenOrMouse = e.pointerType === 'pen' || e.pointerType === 'mouse';
    const isHighPressure = pressure > 0.1; // 压力阈值，可根据设备调整
    
    // 只有处理手写笔、鼠标或有足够压力的输入
    if (!(isPenOrMouse || isHighPressure)) return;
    
    // 单指触摸（包括电磁笔和鼠标）用于绘图
    const p = getPoint(e);
    drawing = true;
    points = [p]; // 重置点数组
    
    // 更新样式
    ctx.lineWidth = getStrokeWidth(p.pressure);
    ctx.globalCompositeOperation = state.hwBrushMode === 'eraser' ? 'destination-out' : 'source-over';
    ctx.strokeStyle = '#1e293b';
    ctx._lastBrushMode = state.hwBrushMode;
    
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
  };

  const onPointerMove = (e) => {
    // 阻止默认行为，防止画布移动
    e.preventDefault();
    
    // 快速检查：如果不在绘图模式或未开始绘制，直接返回
    if (!drawingMode || !drawing) return;
    
    // 防误触逻辑：只处理手写笔和鼠标输入，或者有足够压力的输入
    const pressure = e.pressure || 0;
    const isPenOrMouse = e.pointerType === 'pen' || e.pointerType === 'mouse';
    const isHighPressure = pressure > 0.1; // 压力阈值，可根据设备调整
    
    // 只有处理手写笔、鼠标或有足够压力的输入
    if (!(isPenOrMouse || isHighPressure)) return;
    
    // 获取坐标点
    const p = getPoint(e);
    
    // 直接绘制，减少延迟
    // 只在模式变化时更新样式，减少重复设置
    if (ctx._lastBrushMode !== state.hwBrushMode) {
      ctx.lineWidth = getStrokeWidth(p.pressure);
      ctx.globalCompositeOperation = state.hwBrushMode === 'eraser' ? 'destination-out' : 'source-over';
      ctx.strokeStyle = '#1e293b';
      ctx._lastBrushMode = state.hwBrushMode;
    } else {
      // 只更新线宽（压力变化时）
      ctx.lineWidth = getStrokeWidth(p.pressure);
    }
    
    // 直接绘制线段，减少计算复杂度
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
  };

  const onPointerUp = (e) => {
    // 防误触逻辑：只处理手写笔和鼠标输入，或者有足够压力的输入
    const pressure = e.pressure || 0;
    const isPenOrMouse = e.pointerType === 'pen' || e.pointerType === 'mouse';
    const isHighPressure = pressure > 0.1; // 压力阈值，可根据设备调整
    
    // 只处理手写笔、鼠标或有足够压力的输入
    if (drawing && (isPenOrMouse || isHighPressure)) {
      drawing = false;
      points = []; // 重置点数组
      saveCanvas();
    }
  };

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointerleave', (e) => {
    // 防误触逻辑：只处理手写笔和鼠标输入，或者有足够压力的输入
    const pressure = e.pressure || 0;
    const isPenOrMouse = e.pointerType === 'pen' || e.pointerType === 'mouse';
    const isHighPressure = pressure > 0.1; // 压力阈值，可根据设备调整
    
    // 只处理手写笔、鼠标或有足够压力的输入
    if (drawing && (isPenOrMouse || isHighPressure)) {
      drawing = false;
      points = []; // 重置点数组
      saveCanvas();
    }
  });

  // 阻止触摸事件的默认行为，防止画布移动和长按选择
  canvas.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
  canvas.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
  canvas.addEventListener('touchend', (e) => e.preventDefault(), { passive: false });
}

/**
 * 切换绘图模式
 */
export function toggleDrawingMode() {
  drawingMode = !drawingMode;
  const btn = document.getElementById('btn-drawing-toggle');
  if (btn) {
    // 更新按钮样式
    btn.classList.toggle('bg-white', !drawingMode);
    btn.classList.toggle('shadow-sm', !drawingMode);
    // 更新按钮图标
    const icon = btn.querySelector('i');
    if (icon) {
      if (drawingMode) {
        icon.setAttribute('data-lucide', 'toggle-left');
      } else {
        icon.setAttribute('data-lucide', 'toggle-right');
      }
      // 重新渲染图标
      if (typeof lucide !== 'undefined' && lucide.createIcons) {
        lucide.createIcons();
      }
    }
  }
  
  // 更新画布的pointer-events属性
  if (canvas) {
    if (!drawingMode) {
      // 关闭绘图模式，允许画布容器处理滚动
      canvas.style.pointerEvents = 'none';
    } else {
      // 开启绘图模式，允许画布处理触摸事件
      canvas.style.pointerEvents = 'auto';
    }
  }
}







/**
 * 绘制手写数据到画布
 * @param {string|null} dataUrl  base64 图片或 null
 * @param {function} [onDone] 绘制完成后回调（可选）
 */
export function drawHwData(dataUrl, onDone) {
  if (!ctx) return;
  // 使用原始的CANVAS_WIDTH和CANVAS_HEIGHT，而不是实际的canvas.width和canvas.height
  ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  
  if (dataUrl) {
    const img = new Image();
    img.onload = () => {
      ctx.globalCompositeOperation = 'source-over';
      // 绘制图像时使用原始的CANVAS_WIDTH和CANVAS_HEIGHT
      ctx.drawImage(img, 0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
      onDone?.();
    };
    img.src = dataUrl;
  } else {
    onDone?.();
  }
}

/**
 * 保存当前画布到笔记
 */
export async function saveCanvas() {
  const note = getCurrentNote();
  if (note?.parentId && Array.isArray(note.hwData)) {
    note.hwData[state.currentHwPageIdx] = canvas.toDataURL();
    await persistNotes();
  }
}

/**
 * 更新手写 UI（页码等）
 */
export function updateHwUI() {
  const note = getCurrentNote();
  const total = note?.hwData?.length ?? 1;
  const el = document.getElementById('hw-page-display');
  if (el) el.textContent = `${state.currentHwPageIdx + 1} / ${total}`;
}

/**
 * 添加画布页
 */
export async function addHwPage() {
  const note = getCurrentNote();
  if (!note?.parentId) return;
  if (!Array.isArray(note.hwData)) note.hwData = [null];
  note.hwData.push(null);
  state.currentHwPageIdx = note.hwData.length - 1;
  await persistNotes();
  updateHwUI();
  drawHwData(null);
}

/**
 * 删除当前页
 */
export function deleteHwPage() {
  const note = getCurrentNote();
  if (!note?.parentId || !Array.isArray(note.hwData)) return;
  if (note.hwData.length <= 1) {
    clearCanvas();
    return;
  }
  showChoiceDialog('删除画布', '确定删除当前页画布？', ['确定', '取消']).then(async (choice) => {
    if (choice !== '确定') return;
    note.hwData.splice(state.currentHwPageIdx, 1);
    state.currentHwPageIdx = Math.max(0, state.currentHwPageIdx - 1);
    await persistNotes();
    updateHwUI();
    drawHwData(note.hwData[state.currentHwPageIdx]);
  });
}

/**
 * 切换画布页
 */
export function switchHwPage(dir) {
  const note = getCurrentNote();
  if (!note?.hwData) return;
  const newIdx = state.currentHwPageIdx + dir;
  if (newIdx >= 0 && newIdx < note.hwData.length) {
    state.currentHwPageIdx = newIdx;
    updateHwUI();
    drawHwData(note.hwData[state.currentHwPageIdx]);
  }
}

/**
 * 清空当前页
 */
export function clearCanvas() {
  showChoiceDialog('清空画布', '确定清空当前页画布？', ['确定', '取消']).then(async (choice) => {
    if (choice !== '确定') return;
    ctx?.clearRect(0, 0, canvas.width, canvas.height);
    await saveCanvas();
  });
}

/**
 * 设置钢笔/橡皮
 */
export function setHwBrush(mode) {
  state.hwBrushMode = mode;
  document.getElementById('btn-pen')?.classList.toggle('bg-white', mode === 'pen');
  document.getElementById('btn-eraser')?.classList.toggle('bg-white', mode === 'eraser');
}

/**
 * 同步粗细滑块与数字输入
 */
export function syncStroke(value) {
  // 当输入框为空时，不重置值，而是保持为空
  if (value === '') {
    const num = document.getElementById('stroke-num');
    if (num) num.value = '';
    return;
  }
  
  const v = Math.max(1, Math.min(15, parseInt(value, 10) || 3));
  const slider = document.getElementById('stroke-slider');
  const num = document.getElementById('stroke-num');
  if (slider) slider.value = v;
  if (num) num.value = v;
}

/**
 * 导出手写页
 */
export async function exportCanvas() {
  const note = getCurrentNote();
  const safeName = safeFileName(note?.title || 'Untitled');
  const choice = await showChoiceDialog('导出手写页', '请选择图片导出格式：', ['jpg', 'png']);
  if (!choice) return;
  const blob = await processImageBlob(canvas.toDataURL(), choice);
  downloadFile(blob, `${safeName}_page_${state.currentHwPageIdx + 1}.${choice}`);
}
