/**
 * 应用配置常量
 * 集中管理存储键、分页大小、画布尺寸等
 * 便于后续扩展为在线版本时修改配置
 */

// 本地存储键名（未来可切换为 API 端点）
export const STORAGE_KEY = 'dreamy_notes_v6';

// 笔记本列表每页显示数量
export const PAGE_SIZE = 6;

// 画布尺寸：竖向 A5 纸张 (210mm x 297mm，按 96dpi 约 794x1123，取整为 700x990)
export const CANVAS_WIDTH = 700;
export const CANVAS_HEIGHT = 990;

// 侧边栏宽度范围（像素）
export const SIDEBAR_MIN_WIDTH = 180;
export const SIDEBAR_MAX_WIDTH = 600;
export const SIDEBAR_DEFAULT_WIDTH = 252;

// 移动端断点（与 CSS 保持一致）
export const MOBILE_BREAKPOINT = 768;

// Supabase 配置（请替换为你的实际项目信息）
export const SUPABASE_URL = 'https://wzkatlbybtkevjchwjgf.supabase.co';
export const SUPABASE_ANON_KEY = 'sb_publishable_f3V6FsRt6UP64Tec3FEpFg_EgTdZYeA';

// Supabase 表名
export const NOTES_TABLE = 'notes';
