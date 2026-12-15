// src/ui/home.js - 课堂首页渲染
(function() {
  'use strict';

  const CA = window.CA = window.CA || {};

  // 渲染整个应用
  function render(app, ctx) {
    const state = ctx.state;
    const classData = ctx.classData;
    const groups = CA.roster.buildGroups(classData);
    const { dupNames, needCode } = CA.roster.findDuplicateNames(classData);
    const drawStatus = CA.draw.getDrawStatus(state, classData);
    const scheduleInfo = CA.schedule.getCurrentSchedule(classData);

    // 构建请假名单显示
    const onLeaveStudents = (state.onLeave || []).map(id => {
      const s = classData.students.find(st => st.id === id);
      return s ? { id: s.id, name: CA.roster.getDisplayName(s,classData,needCode) } : null;
    }).filter(Boolean);

    // 构建 HTML
    let html = '';

    // 顶部工具栏
    html += '<div class="topbar">';
    html += '<div class="topbar-left">';
    html += '<span class="class-name">' + escapeHtml(classData.className)+(classData.classId==='demo48'?' · 演示':'') + '</span>';
    html += '<span class="device-date">' + escapeHtml(state.date)+'　'+new Date().toTimeString().slice(0,5) + '</span>';
    html += '<span class="student-count">全班 ' + classData.students.length + ' 人</span>';
    html += '</div>';
    html += '<div class="topbar-right">';
    html += '<button class="tool-btn" data-action="open-leave" type="button">今日请假 (' + onLeaveStudents.length + ')</button>';
    html += '<button class="tool-btn" data-action="open-schedule" type="button">课表与作息</button>';
    html += '<button class="tool-btn" data-action="open-backup" type="button">数据备份</button>';
    html += '<button class="tool-btn" data-action="toggle-fullscreen" type="button">全屏</button>';
    html += '</div>';
    html += '</div>';

    // 主区
    html += '<div class="main-area">';

    // 左侧名单
    html += '<div class="roster-area" id="roster-area">';
    if (classData.students.length === 0) {
      html += '<div class="empty-roster">暂无学生，请检查班级数据</div>';
    } else {
      groups.forEach(group => {
        html += '<div class="group-card" data-group-id="' + escapeHtml(group.id) + '">';
        // 组头
        html += '<div class="group-header">';
        html += '<span class="group-name">' + escapeHtml(group.name) + '</span>';
        html += '<span class="group-score">' + (state.groupPoints[group.id] || 0) + '</span>';
        if (group.id !== '__ungrouped__') {
          html += '<button class="group-add-btn" data-action="group-add" data-group-id="' + escapeHtml(group.id) + '" type="button">+1</button>';
        }
        html += '</div>';
        // 学生行
        group.students.forEach(student => {
          const isOnLeave = (state.onLeave || []).includes(student.id);
          const points = state.points[student.id] || 0;
          const displayName = CA.roster.getDisplayName(student, classData, needCode);
          const isDrawn = (state.lastDraw === student.id);
          html += '<div class="student-row' + (isOnLeave ? ' on-leave' : '') + (isDrawn ? ' drawn' : '') + '" data-student-id="' + escapeHtml(student.id) + '">';
          // 左区：姓名+分数（加分键）
          html += '<button class="student-add" data-action="student-add" data-student-id="' + escapeHtml(student.id) + '" type="button" ' + (isOnLeave ? 'disabled' : '') + '>';
          html += '<span class="student-name">' + escapeHtml(displayName) + '</span>';
          if (isOnLeave) html += '<span class="leave-tag">请假</span>';
          html += '</button>';
          // 中区：分数
          html += '<span class="student-score" style="cursor:pointer">' + points + '</span>';
          // 右区：减号
          html += '<button class="student-sub" data-action="student-sub" data-student-id="' + escapeHtml(student.id) + '" type="button" ' + (isOnLeave ? 'disabled' : '') + ' aria-label="减1分">−</button>';
          html += '</div>';
        });
        html += '</div>';
      });
    }
    html += '</div>';

    // 右侧栏
    html += '<div class="right-panel">';

    // 点名区
    html += '<div class="draw-panel" id="draw-panel">';
    html+='<div class="draw-heading">随机点名<span>本轮剩余 '+drawStatus.candidates.length+' 人</span></div>';
    if (drawStatus.status === 'no_students') {
      html += '<div class="draw-empty">暂无学生</div>';
    } else if (drawStatus.status === 'all_leave') {
      html += '<div class="draw-empty">今日无人可抽</div>';
      html += '<button class="draw-btn" data-action="open-leave" type="button">打开请假面板</button>';
    } else if (drawStatus.status === 'round_end') {
      const lastStudent = state.lastDraw ? classData.students.find(s => s.id === state.lastDraw) : null;
      if (lastStudent) {
        const lastName = CA.roster.getDisplayName(lastStudent, classData, needCode);
        html += '<div class="draw-result">';
        html += '<div class="draw-name'+(lastName.length>4?' long':'')+'">' + escapeHtml(lastName) + '</div>';
        html += '<div class="draw-group">' + escapeHtml(lastStudent.groupId ? (groups.find(g => g.id === lastStudent.groupId) || {}).name || '' : '') + '</div>';
        html += '<div class="draw-score">' + (state.points[lastStudent.id] || 0) + ' 分</div>';
        html += '<div class="draw-actions">';
        html += '<button class="draw-action-btn add" data-action="draw-add" data-student-id="' + escapeHtml(lastStudent.id) + '" type="button">+1</button>';
        html += '<button class="draw-action-btn sub" data-action="draw-sub" data-student-id="' + escapeHtml(lastStudent.id) + '" type="button">−1</button>';
        html += '</div>';
      }
      if(lastStudent)html+='</div>';html += '<div class="draw-status-msg">本轮已结束</div>';
      html += '<button class="draw-btn" data-action="next-round" type="button">开始新一轮</button>';
    } else if (state.lastDraw) {
      const lastStudent = classData.students.find(s => s.id === state.lastDraw);
      if (lastStudent) {
        const lastName = CA.roster.getDisplayName(lastStudent, classData, needCode);
        const lastGroup = groups.find(g => g.id === lastStudent.groupId);
        html += '<div class="draw-result">';
        html += '<div class="draw-name'+(lastName.length>4?' long':'')+'">' + escapeHtml(lastName) + '</div>';
        html += '<div class="draw-group">' + escapeHtml(lastGroup ? lastGroup.name : '未分组') + '</div>';
        html += '<div class="draw-score">' + (state.points[lastStudent.id] || 0) + ' 分</div>';
        html += '<div class="draw-actions">';
        html += '<button class="draw-action-btn add" data-action="draw-add" data-student-id="' + escapeHtml(lastStudent.id) + '" type="button">+1</button>';
        html += '<button class="draw-action-btn sub" data-action="draw-sub" data-student-id="' + escapeHtml(lastStudent.id) + '" type="button">−1</button>';
        html += '</div>';
        html += '</div>';
        if (drawStatus.canRedraw) {
          html += '<button class="draw-btn" data-action="draw" type="button">再抽一人</button>';
        }
      }
    } else {
      html += '<div class="draw-prepare">准备点名</div>';
      html += '<div class="draw-candidates">从本轮在场学生中抽取</div>';
      if (drawStatus.canDraw) {
        html += '<button class="draw-btn" data-action="draw" type="button">随机点名</button>';
      }
    }
    html += '</div>';

    // 今日课堂
    html += '<div class="today-panel" id="today-panel">';
    html += '<button class="today-title" data-action="open-schedule">今日课堂　›'+(scheduleInfo.currentClass?'<span style="float:right;color:#006949;font-size:15px">上课中</span>':'')+'</button>';
    if (scheduleInfo.status === 'weekend' || scheduleInfo.status === 'no_classes') {
      html += '<div class="today-no-class">' + (classData.periods.length?'今日无课':'暂未录入') + '</div>';
    } else if (scheduleInfo.status === 'ended') {
      html += '<div class="today-ended">今日课程已结束</div>';
    } else if (scheduleInfo.currentClass) {
      html += '<div class="today-current">';
      html += '<div class="today-subject" role="button" tabindex="0" data-action="open-schedule">' + escapeHtml(scheduleInfo.currentClass.subject) + '</div>';
      html += '<div class="today-period">' + escapeHtml(scheduleInfo.currentClass.label) + ' ' + scheduleInfo.currentClass.start + '-' + scheduleInfo.currentClass.end + '</div>';
      html += '<div class="today-progress" style="--p:'+scheduleInfo.currentClass.progress+'%">进度 ' + scheduleInfo.currentClass.progress + '%</div>';
      html += '</div>';
      if (scheduleInfo.nextClass) {
        html += '<div class="today-next">';
        html += '<div class="today-next-label">下一节</div>';
        html += '<div class="today-next-subject">' + escapeHtml(scheduleInfo.nextClass.subject || '空课') + '</div>';
        html += '<div class="today-next-time">' + scheduleInfo.nextClass.start + '</div>';
        html += '</div>';
      }
    } else if (scheduleInfo.nextClass) {
      const statusText = scheduleInfo.status === 'before_class' ? '课前' : '课间';
      html += '<div class="today-break">' + statusText + '</div>';
      html += '<div class="today-next">';
      html += '<div class="today-next-label">下一节</div>';
      html += '<div class="today-next-subject">' + escapeHtml(scheduleInfo.nextClass.subject || '空课') + '</div>';
      html += '<div class="today-next-time">' + scheduleInfo.nextClass.start + '</div>';
      html += '</div>';
    }
    // 请假名单
    html += '<div class="today-leave" role="button" tabindex="0" data-action="open-leave">';
    html += '<div class="today-leave-title">今日请假 (' + onLeaveStudents.length + ')</div>';
    if (onLeaveStudents.length === 0) {
      html += '<div class="today-leave-empty">无</div>';
    } else if (onLeaveStudents.length <= 2) {
      html += '<div class="today-leave-names">' + onLeaveStudents.map(s => escapeHtml(s.name)).join('、') + '</div>';
    } else {
      html += '<div class="today-leave-names">' + onLeaveStudents.slice(0, 2).map(s => escapeHtml(s.name)).join('、') + ' 等 ' + onLeaveStudents.length + ' 人</div>';
      html += '<button class="today-leave-expand" data-action="expand-leave" type="button">展开全部</button>';
    }
    html += '</div>';
    html += '</div>';

    html += '</div>'; // right-panel
    html += '</div>'; // main-area

    // 底部操作栏
    html += '<div class="bottom-bar" id="bottom-bar" aria-live="polite">';
    if (state.undo) {
      const undoTarget = state.undo.kind === 'student'
        ? classData.students.find(s => s.id === state.undo.targetId)
        : classData.groups.find(g => g.id === state.undo.targetId);
      const undoName = undoTarget ? ((state.undo.kind==='student'?CA.roster.getDisplayName(undoTarget,classData,CA.roster.findDuplicateNames(classData).needCode):undoTarget.name) || undoTarget.id) : state.undo.targetId;
      const undoDelta = state.undo.after - state.undo.before;
      const undoDir = undoDelta > 0 ? '+' + undoDelta : String(undoDelta);
      html += '<div class="bottom-undo">';
      html += '<span class="bottom-undo-text">最近: ' + escapeHtml(undoName) + ' ' + undoDir+'　'+state.undo.before+' → '+state.undo.after + '</span>';
      html += '<button class="bottom-undo-btn" data-action="undo" type="button">撤销</button>';
      html += '</div>';
    } else {
      html += '<div class="bottom-idle">点击姓名加 1 分</div>';
    }
    html += '<div class="bottom-status" id="bottom-status">' + (ctx.storageOk ? '已保存到本机' : '未保存，请重试或导出备份') + '</div>';
    html += '</div>';

    // 面板容器
    html += '<div class="panel-overlay" id="panel-overlay" style="display:none;"></div>';
    html += '<div class="panel-container" id="panel-container"></div>';

    const scroll=app.querySelector('.roster-area')?.scrollTop||0;
    app.innerHTML = html;
    app.querySelector('.roster-area').scrollTop=scroll;
    if(!classData.students.length)app.querySelector('.tool-btn').disabled=true;
    app.querySelector('[data-action="toggle-fullscreen"]').textContent=document.fullscreenElement?'退出全屏':'全屏';

    // 绑定事件
    bindEvents(app, ctx);
  }

  // 事件绑定
  function bindEvents(app, ctx) {
    if(app.bound)return;app.bound=true;app.addEventListener('click', function(e) { if(app.dataset.locked)return;
      const btn = e.target.closest('[data-action]');
      if(!btn && e.target.closest(".student-score")){e.target.closest(".student-row").querySelector(".student-add").click();return} if (!btn) return;
      const action = btn.dataset.action;
      handleAction(action, btn, ctx);
    });
  }

  function handleAction(action, btn, ctx) {
    const state = ctx.state;
    const classData = ctx.classData;

    switch (action) {
      case 'student-add':
        ctx.dispatch({ type: 'SCORE', kind: 'student', targetId: btn.dataset.studentId, delta: 1 });
        break;
      case 'student-sub':
        ctx.dispatch({ type: 'SCORE', kind: 'student', targetId: btn.dataset.studentId, delta: -1 });
        break;
      case 'group-add':
        ctx.dispatch({ type: 'SCORE', kind: 'group', targetId: btn.dataset.groupId, delta: 1 });
        break;
      case 'draw-add':
        ctx.dispatch({ type: 'SCORE', kind: 'student', targetId: btn.dataset.studentId, delta: 1 });
        break;
      case 'draw-sub':
        ctx.dispatch({ type: 'SCORE', kind: 'student', targetId: btn.dataset.studentId, delta: -1 });
        break;
      case 'draw':
        ctx.dispatch({ type: 'DRAW' });
        break;
      case 'next-round':
        ctx.dispatch({ type: 'NEXT_ROUND' });
        break;
      case 'undo':
        ctx.dispatch({ type: 'UNDO' });
        break;
      case 'open-leave': if(!classData.students.length)return;
        CA.ui.leave.open(ctx);
        break;
      case 'open-schedule':
        CA.ui.schedule.open(ctx);
        break;
      case 'open-backup':
        CA.ui.backup.open(ctx);
        break;
      case 'toggle-fullscreen':
        toggleFullscreen();
        break;
      case 'expand-leave':
        CA.ui.leave.open(ctx);
        break;
    }
  }

  function expandLeaveList(ctx) {
    const panel = document.querySelector('.today-leave');
    if (!panel) return;
    const names = panel.querySelector('.today-leave-names');
    if (!names) return;
    const onLeaveStudents = (ctx.state.onLeave || []).map(id => {
      const s = ctx.classData.students.find(st => st.id === id);
      return s ? s.name : null;
    }).filter(Boolean);
    names.innerHTML = onLeaveStudents.map(n => escapeHtml(n)).join('、');
    const expandBtn = panel.querySelector('.today-leave-expand');
    if (expandBtn) expandBtn.style.display = 'none';
  }

  function toggleFullscreen() {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(function() {
        window.CA.notice('可使用浏览器的全屏功能');
      });
    } else {
      document.exitFullscreen();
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

  // 局部刷新：只更新分数相关 DOM
  function refreshScores(app, ctx) {
    const state = ctx.state;
    const classData = ctx.classData;
    const groups = CA.roster.buildGroups(classData);
    const { needCode } = CA.roster.findDuplicateNames(classData);

    groups.forEach(group => {
      group.students.forEach(student => {
        const row = app.querySelector('.student-row[data-student-id="' + CSS.escape(student.id) + '"]');
        if (!row) return;
        const scoreEl = row.querySelector('.student-score');
        if (scoreEl) scoreEl.textContent = state.points[student.id] || 0;
        // 更新请假状态
        const isOnLeave = (state.onLeave || []).includes(student.id);
        const addBtn = row.querySelector('.student-add');
        const subBtn = row.querySelector('.student-sub');
        if (isOnLeave) {
          row.classList.add('on-leave');
          if (addBtn) addBtn.disabled = true;
          if (subBtn) subBtn.disabled = true;
          if (!row.querySelector('.leave-tag')) {
            const nameSpan = addBtn.querySelector('.student-name');
            if (nameSpan) {
              const tag = document.createElement('span');
              tag.className = 'leave-tag';
              tag.textContent = '请假';
              addBtn.insertBefore(tag, nameSpan.nextSibling);
            }
          }
        } else {
          row.classList.remove('on-leave');
          if (addBtn) addBtn.disabled = false;
          if (subBtn) subBtn.disabled = false;
          const tag = row.querySelector('.leave-tag');
          if (tag) tag.remove();
        }
        // 更新抽中高亮
        const isDrawn = state.lastDraw === student.id;
        if (isDrawn) row.classList.add('drawn');
        else row.classList.remove('drawn');
      });
      // 更新组分
      const groupScore = group.id === '__ungrouped__' ? null : state.groupPoints[group.id] || 0;
      const groupEl = app.querySelector('.group-card[data-group-id="' + CSS.escape(group.id) + '"]');
      if (groupEl) {
        const scoreEl = groupEl.querySelector('.group-score');
        if (scoreEl && groupScore !== null) scoreEl.textContent = groupScore;
      }
    });

    // 同步点名结果区分数（F02：所有位置的分数同步更新）
    if (state.lastDraw) {
      const drawScoreEl = app.querySelector('.draw-score');
      if (drawScoreEl) drawScoreEl.textContent = (state.points[state.lastDraw] || 0) + ' 分';
    }

    // 刷新底栏
    refreshBottomBar(app, ctx);
  }

  function refreshBottomBar(app, ctx) {
    const bottomBar = app.querySelector('#bottom-bar');
    if (!bottomBar) return;
    const state = ctx.state;
    const classData = ctx.classData;

    let undoHtml = '';
    if (state.undo) {
      const undoTarget = state.undo.kind === 'student'
        ? classData.students.find(s => s.id === state.undo.targetId)
        : classData.groups.find(g => g.id === state.undo.targetId);
      const undoName = undoTarget ? ((state.undo.kind==='student'?CA.roster.getDisplayName(undoTarget,classData,CA.roster.findDuplicateNames(classData).needCode):undoTarget.name) || undoTarget.id) : state.undo.targetId;
      const undoDelta = state.undo.after - state.undo.before;
      const undoDir = undoDelta > 0 ? '+' + undoDelta : String(undoDelta);
      undoHtml = '<div class="bottom-undo">';
      undoHtml += '<span class="bottom-undo-text">最近: ' + escapeHtml(undoName) + ' ' + undoDir+'　'+state.undo.before+' → '+state.undo.after + '</span>';
      undoHtml += '<button class="bottom-undo-btn" data-action="undo" type="button">撤销</button>';
      undoHtml += '</div>';
    } else {
      undoHtml = '<div class="bottom-idle">点击姓名加 1 分</div>';
    }
    const undoSection = bottomBar.querySelector('.bottom-undo, .bottom-idle');
    if (undoSection) {
      undoSection.outerHTML = undoHtml;
    }
    // 更新保存状态
    const statusEl = bottomBar.querySelector('#bottom-status');
    if (statusEl) {
      statusEl.textContent = ctx.storageOk ? '已保存到本机' : '未保存，请重试或导出备份';
    }
  }

  CA.ui = CA.ui || {};
  CA.ui.home = {
    render,
    refreshScores,
    refreshBottomBar,
    escapeHtml,
    handleAction
  };
})();
