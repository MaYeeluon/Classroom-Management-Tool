// src/ui/backup.js - 备份面板
(function() {
  'use strict';

  const CA = window.CA = window.CA || {};

  function open(ctx) {
    const overlay = document.getElementById('panel-overlay');
    const container = document.getElementById('panel-container');
    if (!overlay || !container) return;

    let html = '';
    html += '<div class="panel backup-panel">';
    html += '<div class="panel-header">';
    html += '<span class="panel-title">数据备份</span>';
    html += '<button class="panel-close" data-action="close-panel" type="button">×</button>';
    html += '</div>';
    html += '<div class="panel-body">';

    html += '<div class="backup-section">';
    html += '<button class="backup-btn" data-action="export-backup" type="button">导出备份</button>';
    html += '</div>';

    html += '<div class="backup-section">';
    html += '<div class="backup-section-title">恢复备份</div>';
    html += '<input type="file" id="backup-file-input" accept=".json" style="display:none;">';
    html += '<button class="backup-btn" data-action="import-backup" type="button">选择备份文件</button>';
    html += '<div class="backup-preview" id="backup-preview"></div>';
    html += '</div>';

    html += '</div>';
    html += '<div class="panel-footer">';
    html += '<button class="panel-btn cancel" data-action="close-panel" type="button">关闭</button>';
    html += '</div>';
    html += '</div>';

    container.innerHTML = html;
    overlay.style.display = 'block';

    document.addEventListener('keydown', escHandler);

    // 绑定到本次新建的面板元素，避免监听器累积
    const panelEl = container.querySelector('.panel');
    if (panelEl) {
      panelEl.addEventListener('click', function(e) {
        const btn = e.target.closest('[data-action]');
        if (!btn) return;
        const action = btn.dataset.action;
        if (action === 'close-panel') close();
        else if (action === 'export-backup') exportBackup(ctx);
        else if (action === 'import-backup') {
          document.getElementById('backup-file-input').click();
        }
      });
    }

    // 文件选择
    const fileInput = document.getElementById('backup-file-input');
    if (fileInput) {
      fileInput.addEventListener('change', function(e) {
        const file = e.target.files[0];
        if (!file) return;
        const preview=document.getElementById('backup-preview');preview.replaceChildren();
        const seq=fileInput.seq=(fileInput.seq||0)+1;
        if(file.size>5242880){preview.textContent='备份超过 5MB';return}
        const reader = new FileReader();
        reader.onload = function(ev) {
          const text = ev.target.result;
          if(fileInput.isConnected&&fileInput.seq===seq)handleBackupFile(ctx, text);
        };
        reader.readAsText(file, 'UTF-8');
      });
    }
  }

  function escHandler(e) {
    if (e.key === 'Escape') close();
  }

  function close() {
    const overlay = document.getElementById('panel-overlay');
    const container = document.getElementById('panel-container');
    if (overlay) overlay.style.display = 'none';
    if (container) container.innerHTML = '';
    document.removeEventListener('keydown', escHandler);
  }

  function exportBackup(ctx) {
    const json = CA.backup.exportBackup(ctx.state, ctx.classData);
    const filename = CA.backup.getBackupFilename(ctx.state);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  function handleBackupFile(ctx, text) {
    const validation = CA.backup.validateBackup(text);
    const previewEl = document.getElementById('backup-preview');
    if (!validation.ok) {
      if (previewEl) {
        previewEl.innerHTML = '<div class="backup-error">校验失败: ' + escapeHtml(validation.error) + '</div>';
      }
      return;
    }

    const backupData = validation.data;
    const preview = CA.backup.previewBackup(backupData, ctx.classData);

    // 检查班级和学期匹配
    if (backupData.state.classId !== ctx.classData.classId || backupData.state.termId !== ctx.classData.termId) {
      if (previewEl) {
        previewEl.innerHTML = '<div class="backup-error">班级或学期不匹配，无法恢复</div>';
      }
      return;
    }

    if (previewEl) {
      let html = '<div class="backup-info">';
      html += '<div>备份日期: ' + escapeHtml(preview.date) + '</div>';
      html += '<div>在册人数: ' + preview.studentCount + '</div>';
      html += '<div>同 ID 匹配: ' + preview.matched + '</div>';
      html += '<div>新增: ' + preview.added + ' 人</div>';
      html += '<div>移除: ' + preview.removed + ' 人</div>';
      html += '</div>';
      html += '<div class="backup-confirm">';
      html += '<p>恢复将覆盖当前数据，确认恢复并覆盖？</p>';
      html += '<button class="backup-btn confirm" data-action="confirm-restore" type="button">恢复并覆盖</button>';
      html += '</div>';
      previewEl.innerHTML = html;
    }

    // 绑定确认按钮
    previewEl.querySelector('.confirm').addEventListener('click', function(e) {
      const btn = e.target.closest('[data-action="confirm-restore"]');
      if (!btn) return;
      // 恢复
      if(ctx.dispatch({type:'RESTORE',backupState:backupData.state}).ok)close();
    });
  }

  function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  CA.ui.backup = { open, close };
})();
