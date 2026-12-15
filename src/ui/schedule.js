// src/ui/schedule.js - 课表面板
(function() {
  'use strict';

  const CA = window.CA = window.CA || {};

  let currentView = 'week';

  function open(ctx) {
    const classData = ctx.classData;
    const overlay = document.getElementById('panel-overlay');
    const container = document.getElementById('panel-container');
    if (!overlay || !container) return;

    currentView = 'week';
    renderPanel(ctx);

    overlay.style.display = 'block';

    document.addEventListener('keydown', escHandler);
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

  function renderPanel(ctx) {
    const classData = ctx.classData;
    const container = document.getElementById('panel-container');
    if (!container) return;

    let html = '';
    html += '<div class="panel schedule-panel">';
    html += '<div class="panel-header">';
    html += '<div class="panel-tabs">';
    html += '<button class="panel-tab' + (currentView === 'week' ? ' active' : '') + '" data-action="tab-week" type="button">周课表</button>';
    html += '<button class="panel-tab' + (currentView === 'schedule' ? ' active' : '') + '" data-action="tab-schedule" type="button">作息表</button>';
    html += '</div>';
    html += '<button class="panel-close" data-action="close-panel" type="button">×</button>';
    html += '</div>';
    html += '<div class="panel-body">';

    if(!classData.periods.length)html+='<p>暂未录入</p>';else if (currentView === 'week') {
      const rows = CA.schedule.buildWeekView(classData);
      html += '<table class="schedule-table">';
      html += '<thead><tr><th>节次</th><th>时间</th>';
      ['周一', '周二', '周三', '周四', '周五'].forEach(d => {
        html += '<th>' + d + '</th>';
      });
      html += '</tr></thead>';
      html += '<tbody>';
      rows.forEach(row => {
        const now=new Date().toTimeString().slice(0,5);
        html += now>=row.start&&now<row.end?'<tr style="background:#e6f2ff">':'<tr>';
        html += '<td class="sch-label">' + escapeHtml(row.label) + '</td>';
        html += '<td class="sch-time">' + row.start + '-' + row.end + '</td>';
        row.cells.forEach(cell => {
          const today = new Date().getDay();
          const dayIdx = ['周一', '周二', '周三', '周四', '周五'].indexOf(cell.day);
          const isToday = (dayIdx + 1) === today;
          html += '<td class="sch-cell' + (isToday ? ' today' : '') + '">' + escapeHtml(cell.subject) + '</td>';
        });
        html += '</tr>';
      });
      html += '</tbody>';
      html += '</table>';
    } else {
      const rows = CA.schedule.buildScheduleView(classData);
      html += '<table class="schedule-table schedule-table-single">';
      html += '<thead><tr><th>节次</th><th>开始</th><th>结束</th></tr></thead>';
      html += '<tbody>';
      rows.forEach(row => {
        const now=new Date().toTimeString().slice(0,5);
        html += now>=row.start&&now<row.end?'<tr style="background:#e6f2ff">':'<tr>';
        html += '<td class="sch-label">' + escapeHtml(row.label) + '</td>';
        html += '<td class="sch-time">' + escapeHtml(row.start) + '</td>';
        html += '<td class="sch-time">' + escapeHtml(row.end) + '</td>';
        html += '</tr>';
      });
      html += '</tbody>';
      html += '</table>';
    }

    html += '</div>';
    html += '<div class="panel-footer">';
    html += '<button class="panel-btn cancel" data-action="close-panel" type="button">关闭</button>';
    html += '</div>';
    html += '</div>';

    container.innerHTML = html;

    // 绑定到本次新建的面板元素，避免监听器累积
    const panelEl = container.querySelector('.panel');
    if (panelEl) {
      panelEl.addEventListener('click', function(e) {
        const btn = e.target.closest('[data-action]');
        if (!btn) return;
        const action = btn.dataset.action;
        if (action === 'close-panel') close();
        else if (action === 'tab-week') { currentView = 'week'; renderPanel(ctx); }
        else if (action === 'tab-schedule') { currentView = 'schedule'; renderPanel(ctx); }
      });
    }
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

  CA.ui.schedule = { open, close };
})();
