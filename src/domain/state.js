// src/domain/state.js - 状态管理与命令分发
(function() {
  'use strict';

  const CA = window.CA = window.CA || {};

  // 创建初始状态
  function createInitialState(classData) {
    const points = {};
    const groupPoints = {};
    classData.students.forEach(s => { points[s.id] = 0; });
    classData.groups.forEach(g => { groupPoints[g.id] = 0; });
    return {
      schemaVersion: 1,
      classId: classData.classId,
      termId: classData.termId,
      revision: 0,
      updatedAt: new Date().toISOString(),
      roster: classData.students.map(s => ({ id: s.id, name: s.name, groupId: s.groupId })),
      groups: classData.groups.map(g => ({ id: g.id, name: g.name })),
      points: points,
      groupPoints: groupPoints,
      date: CA.date.getLocalDate(),
      onLeave: [],
      drawn: [],
      lastDraw: null,
      undo: null
    };
  }

  // 从备份恢复状态（按 ID 合并）
  function restoreFromBackup(currentState, backupState, classData) {
    const newState = JSON.parse(JSON.stringify(currentState)); const state=currentState;

    // 合并学生分数：同 ID 以备份为准
    const newPoints = {...state.points};
    const backupIds = new Set(Object.keys(backupState.points || {}));
    classData.students.forEach(s => {
      if (backupState.points && backupState.points[s.id] !== undefined) {
        newPoints[s.id] = backupState.points[s.id];
      } else {
        newPoints[s.id] = (currentState.points && currentState.points[s.id]) || 0;
      }
    });
    newState.points = newPoints;

    // 合并组分数
    const newGroupPoints = {...state.groupPoints};
    classData.groups.forEach(g => {
      if (backupState.groupPoints && backupState.groupPoints[g.id] !== undefined) {
        newGroupPoints[g.id] = backupState.groupPoints[g.id];
      } else {
        newGroupPoints[g.id] = (currentState.groupPoints && currentState.groupPoints[g.id]) || 0;
      }
    });
    newState.groupPoints = newGroupPoints;

    // 旧日备份清除日状态
    newState.onLeave = [];
    newState.drawn = [];
    newState.lastDraw = null;
    if(backupState.date===CA.date.getLocalDate()){
      const active=k=>classData.students.some(x=>x.id===k);
      newState.onLeave=backupState.onLeave.filter(active);
      newState.drawn=backupState.drawn.filter(active);
      if(active(backupState.lastDraw))newState.lastDraw=backupState.lastDraw;
    }
    newState.undo = null;

    newState.revision = (newState.revision || 0) + 1;
    newState.updatedAt = new Date().toISOString();

    return newState;
  }

  // 名单合并：学生更新后保留旧分
  function reconcileRoster(state, newClassData) {
    const newState = JSON.parse(JSON.stringify(state));
    const newPoints = {...state.points};
    const newGroupPoints = {...state.groupPoints};

    // 保留旧分，新成员赋 0
    newClassData.students.forEach(s => {
      if (state.points && state.points[s.id] !== undefined) {
        newPoints[s.id] = state.points[s.id];
      } else {
        newPoints[s.id] = 0;
      }
    });
    newState.points = newPoints;

    newClassData.groups.forEach(g => {
      if (state.groupPoints && state.groupPoints[g.id] !== undefined) {
        newGroupPoints[g.id] = state.groupPoints[g.id];
      } else {
        newGroupPoints[g.id] = 0;
      }
    });
    newState.groupPoints = newGroupPoints;

    newState.roster = newClassData.students.map(s => ({ id: s.id, name: s.name, groupId: s.groupId }));
    newState.groups = newClassData.groups.map(g => ({ id: g.id, name: g.name }));

    if(JSON.stringify(newState.roster)!==JSON.stringify(state.roster)||JSON.stringify(newState.groups)!==JSON.stringify(state.groups)||!CA.score.validUndo(state))newState.undo=null;
    // 清理已退班学生的日状态
    const activeIds = new Set(newClassData.students.map(s => s.id));
    newState.onLeave = (newState.onLeave || []).filter(id => activeIds.has(id));
    newState.drawn = (newState.drawn || []).filter(id => activeIds.has(id));
    if (newState.lastDraw && !activeIds.has(newState.lastDraw)) {
      newState.lastDraw = null;
    }

    if(JSON.stringify(newState)===JSON.stringify(state))return newState; newState.revision = (newState.revision || 0) + 1;
    newState.updatedAt = new Date().toISOString();

    return newState;
  }

  // 统一 dispatch
  // cmd: { type, ...payload }
  // classData: 当前班级数据
  // randomFn: 随机数函数（测试可注入）
  // 返回 { ok, state, error, ... }
  function dispatch(state, cmd, classData, randomFn) {
    const now = Date.now();
    const newDate = CA.date.getLocalDate();

    // 跨日检查
    if (CA.date.isDateChanged(state, newDate)) {
      const rollResult = CA.date.rollDay(state, newDate);
      state = rollResult.state;
    }

    switch (cmd.type) {
      case 'SCORE': {
        if (CA.score.isDuplicateScore(cmd.kind, cmd.targetId, cmd.delta, now)) {
          return { ok: false, state, error: '操作过于频繁' };
        }
        const result = CA.score.score(state, cmd.kind, cmd.targetId, cmd.delta);
        if (!result.ok) return { ok: false, state, error: result.error };
        return { ok: true, state: result.state };
      }

      case 'UNDO': {
        const result = CA.score.undo(state);
        if (!result.ok) return { ok: false, state, error: result.error };
        return { ok: true, state: result.state };
      }

      case 'LEAVE_BATCH': {
        const onLeave=classData.students.map(x=>x.id).filter(k=>cmd.ids.includes(k));
        return {ok:true,state:{...state,onLeave,lastDraw:onLeave.includes(state.lastDraw)?null:state.lastDraw,revision:state.revision+1,updatedAt:new Date().toISOString()}};
      }
      case 'SET_LEAVE': {
        const newState = JSON.parse(JSON.stringify(state));
        const leaveSet = new Set(newState.onLeave || []);
        if (cmd.action === 'add') {
          leaveSet.add(cmd.studentId);
        } else {
          leaveSet.delete(cmd.studentId);
        }
        newState.onLeave = Array.from(leaveSet);
        // 如果最后抽中者被标为请假，清除结果（保留已抽记录）
        if (cmd.action === 'add' && newState.lastDraw === cmd.studentId) {
          newState.lastDraw = null;
        }
        newState.revision = (newState.revision || 0) + 1;
        newState.updatedAt = new Date().toISOString();
        return { ok: true, state: newState };
      }

      case 'DRAW': {
        const drawResult = CA.draw.draw(state, classData, randomFn || Math.random);
        if (!drawResult.ok) return { ok: false, state, error: drawResult.error };
        return { ok: true, state: drawResult.state, selectedId: drawResult.selectedId };
      }

      case 'NEXT_ROUND': {
        const result = CA.draw.nextRound(state);
        return { ok: true, state: result.state };
      }

      case 'ROLL_DAY': {
        const result = CA.date.rollDay(state, newDate);
        return { ok: true, state: result.state, changed: result.changed };
      }

      case 'RESTORE': {
        const newState = restoreFromBackup(state, cmd.backupState, classData);
        return { ok: true, state: newState };
      }

      case 'RECONCILE': {
        const newState = reconcileRoster(state, classData);
        return { ok: true, state: newState };
      }

      default:
        return { ok: false, state, error: '未知命令: ' + cmd.type };
    }
  }

  CA.state = {
    createInitialState,
    restoreFromBackup,
    reconcileRoster,
    dispatch
  };
})();
