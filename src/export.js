/**
 * 导出功能
 * 支持：文本笔记 Word/Markdown，手写笔记 JPG/PNG
 * 单条导出与批量导出
 */

import { state } from './state.js';
import { showChoiceDialog } from './dialogs.js';
import { safeFileName, downloadFile, processImageBlob } from './utils.js';
import { parseMarkdown } from './markdown.js';

// 需要 JSZip，在 HTML 中通过 CDN 引入
const JSZip = typeof window !== 'undefined' ? window.JSZip : null;

/**
 * 获取当前导出目标（选择模式下为已勾选，否则为当前笔记）
 */
function getExportTargets() {
  if (state.isSelectMode && state.selectedIds.size > 0) {
    return state.notes.filter((n) => state.selectedIds.has(n.id));
  }
  const cur = state.notes.find((n) => n.id === state.currentNoteId);
  return cur ? [cur] : [];
}

/**
 * 将 Markdown 转为 HTML（用于 Word 导出）
 */
function markdownToHtml(content) {
  return `<!DOCTYPE html><html><head><meta charset='utf-8'></head><body>${parseMarkdown(content || '')}</body></html>`;
}

/**
 * 批量导出入口：弹窗选择格式后执行
 */
export async function exportSelected() {
  const targets = getExportTargets();
  if (targets.length === 0) return;

  const textNotes = targets.filter((n) => !n.parentId);
  const hwNotes = targets.filter((n) => n.parentId && Array.isArray(n.hwData));

  // 文本笔记导出
  if (textNotes.length > 0) {
    const choice = await showChoiceDialog(
      '导出文本笔记',
      `共 ${textNotes.length} 篇，请选择格式：`,
      ['word', 'markdown']
    );
    if (choice) {
      const isDoc = choice === 'word';
      const ext = isDoc ? 'doc' : 'md';
      if (textNotes.length === 1) {
        const n = textNotes[0];
        const blob = new Blob(
          [isDoc ? markdownToHtml(n.content) : (n.content || '')],
          { type: isDoc ? 'application/msword' : 'text/markdown' }
        );
        downloadFile(blob, `${safeFileName(n.title)}.${ext}`);
      } else if (JSZip) {
        const zip = new JSZip();
        textNotes.forEach((n) =>
          zip.file(
            `${safeFileName(n.title)}.${ext}`,
            isDoc ? markdownToHtml(n.content) : (n.content || '')
          )
        );
        const blob = await zip.generateAsync({ type: 'blob' });
        downloadFile(blob, 'text_notes_batch.zip');
      }
    }
  }

  // 手写笔记导出
  if (hwNotes.length > 0) {
    const choice = await showChoiceDialog(
      '导出手写笔记',
      `共 ${hwNotes.length} 本，请选择图片格式：`,
      ['jpg', 'png']
    );
    if (choice && JSZip) {
      const rootZip = new JSZip();
      const results = [];
      for (const note of hwNotes) {
        const singleZip = new JSZip();
        const prefix = safeFileName(note.title);
        for (let i = 0; i < note.hwData.length; i++) {
          if (note.hwData[i]) {
            const blob = await processImageBlob(note.hwData[i], choice);
            singleZip.file(`${prefix}_page_${i + 1}.${choice}`, blob);
          }
        }
        const count = Object.keys(singleZip.files).length;
        if (count > 0) {
          results.push({ name: prefix, blob: await singleZip.generateAsync({ type: 'blob' }) });
        }
      }
      if (results.length === 1) {
        downloadFile(results[0].blob, `${results[0].name}_images.zip`);
      } else if (results.length > 1) {
        results.forEach((r) => rootZip.file(`${r.name}.zip`, r.blob));
        downloadFile(await rootZip.generateAsync({ type: 'blob' }), 'handwriting_collection.zip');
      }
    }
  }
}
