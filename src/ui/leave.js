// src/ui/leave.js - 请假面板
(function() {
  'use strict';

  const CA = window.CA = window.CA || {};

  let leaveDraft = null;

  function open(ctx) { ctx.leaveDate=ctx.state.date;
    const state = ctx.state;
    const classData = ctx.classData;
    const groups = CA.roster.buildGroups(classData);
    const { needCode } = CA.roster.findDuplicateNames(classData);

    // 复制 onLeave 到草稿
    leaveDraft = new Set(state.onLeave || []);

    const overlay = document.getElementById('panel-overlay');
    const container = document.getElementById('panel-container');
    if (!overlay || !container) return;

    let html = '';
    html += '<div class="panel leave-panel">';
    html += '<div class="panel-header">';
    html += '<span class="panel-title">今日请假 - ' + escapeHtml(state.date) + ' (' + leaveDraft.size + '人)</span>';
    html += '<button class="panel-close" data-action="close-panel" type="button">×</button>';
    html += '</div>';
    html += '<div class="panel-body">';

    groups.forEach(group => {
      html += '<div class="leave-group">';
      html += '<div class="leave-group-name">' + escapeHtml(group.name) + '</div>';
      group.students.forEach(student => {
        const checked = leaveDraft.has(student.id);
        const displayName = CA.roster.getDisplayName(student, classData, needCode);
        html += '<label class="leave-item' + (checked ? ' checked' : '') + '">';
        html += '<input type="checkbox" data-leave-id="' + escapeHtml(student.id) + '"' + (checked ? ' checked' : '') + '>';
        html += '<span class="leave-item-name">' + escapeHtml(displayName) + '</span>';
        html += '</label>';
      });
      html += '</div>';
    });

    html += '</div>';
    html += '<div class="panel-footer">';
    html += '<button class="panel-btn cancel" data-action="close-panel" type="button">取消</button>';
    html += '<button class="panel-btn save" data-action="save-leave" type="button">保存</button>';
    html += '</div>';
    html += '</div>';

    container.innerHTML = html;
    overlay.style.display = 'block';

    // 绑定 checkbox 变化
    container.querySelectorAll('input[type="checkbox"]').forEach(cb => {
      cb.addEventListener('change', function() {
        const id = this.dataset.leaveId;
        if (this.checked) {
          leaveDraft.add(id);
        } else {
          leaveDraft.delete(id);
        }
        const label = this.closest('.leave-item');
        if (label) label.classList.toggle('checked', this.checked);
        const title = container.querySelector('.panel-title');
        if (title) {
          title.textContent = '今日请假 - ' + escapeHtml(state.date) + ' (' + leaveDraft.size + '人)';
        }
      });
    });

    // 绑定面板内按钮（绑定到本次新建的面板元素，避免监听器累积）
    const panelEl = container.querySelector('.panel');
    if (panelEl) {
      panelEl.addEventListener('click', function(e) {
        const btn = e.target.closest('[data-action]');
        if (!btn) return;
        const action = btn.dataset.action;
        if (action === 'close-panel') {
          close();
        } else if (action === 'save-leave') {
          saveLeave(ctx);
        }
      });
    }

    // Esc 关闭
    document.addEventListener('keydown', escHandler);
  }

  function escHandler(e) {
    if (e.key === 'Escape') {
      close();
    }
  }

  function close() {
    const overlay = document.getElementById('panel-overlay');
    const container = document.getElementById('panel-container');
    if (overlay) overlay.style.display = 'none';
    if (container) container.innerHTML = '';
    document.removeEventListener('keydown', escHandler);
    leaveDraft = null;
  }

  function saveLeave(ctx) {
    const ids = Array.from(leaveDraft || []);
    if(ctx.leaveDate!==CA.date.getLocalDate()){close();ctx.checkDate();return;}
    if(ctx.dispatch({type:'LEAVE_BATCH',ids}).ok)close();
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

  CA.ui.leave = { open, close };
})();
