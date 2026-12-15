// src/domain/score.js - 计分与撤销
(function() {
  'use strict';

  const CA = window.CA = window.CA || {};

  // 计分函数：kind='student'|'group', targetId, delta=+1|-1
  // 返回 { ok, state, undo }
  function score(state, kind, targetId, delta) {
    if(![1,-1].includes(delta)||(kind==='student'?state.onLeave.includes(targetId)||!state.roster.some(x=>x.id===targetId):delta<0||!state.groups.some(x=>x.id===targetId)))return {ok:false,error:'无效计分'};
    // 深拷贝状态
    const newState = JSON.parse(JSON.stringify(state));
    const points = newState.points;
    const groupPoints = newState.groupPoints;

    if (kind === 'student') {
      const current = points[targetId] || 0;
      const after = current + delta; if(!Number.isSafeInteger(after))return {ok:false,error:'分数超出范围'};
      points[targetId] = after;
      newState.undo = {
        opId: 'op_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8),
        kind: 'student',
        targetId: targetId,
        before: current,
        after: after,
        at: new Date().toISOString()
      };
    } else if (kind === 'group') {
      const current = groupPoints[targetId] || 0;
      const after = current + delta; if(!Number.isSafeInteger(after))return {ok:false,error:'分数超出范围'};
      groupPoints[targetId] = after;
      newState.undo = {
        opId: 'op_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8),
        kind: 'group',
        targetId: targetId,
        before: current,
        after: after,
        at: new Date().toISOString()
      };
    } else {
      return { ok: false, error: '未知计分类型' };
    }

    newState.revision = (newState.revision || 0) + 1;
    newState.updatedAt = new Date().toISOString();

    return { ok: true, state: newState, undo: newState.undo };
  }

  // 撤销最近一笔计分
  function validUndo(state){
    const u=state.undo;
    if(!u||!Number.isSafeInteger(u.before)||!Number.isSafeInteger(u.after))return false;
    return u.kind==='student'?state.roster.some(x=>x.id===u.targetId)&&state.points[u.targetId]===u.after&&Math.abs(u.after-u.before)===1:u.kind==='group'&&state.groups.some(x=>x.id===u.targetId)&&state.groupPoints[u.targetId]===u.after&&u.after===u.before+1&&u.before>=0;
  }
  function undo(state) {
    if (!validUndo(state)) {
      return { ok: false, error: '没有可撤销的计分' };
    }
    const newState = JSON.parse(JSON.stringify(state));
    const u = newState.undo;

    if (u.kind === 'student') {
      newState.points[u.targetId] = u.before;
    } else if (u.kind === 'group') {
      newState.groupPoints[u.targetId] = u.before;
    }

    newState.undo = null;
    newState.revision = (newState.revision || 0) + 1;
    newState.updatedAt = new Date().toISOString();

    return { ok: true, state: newState };
  }

  // 300ms 防重键
  const _lastScore = {};
  function isDuplicateScore(kind, targetId, delta, now) {
    const key = kind + ':' + targetId + ':' + (delta > 0 ? 'add' : 'sub');
    const last = _lastScore[key];
    if (last && (now - last) < 300) {
      return true;
    }
    _lastScore[key] = now;
    return false;
  }

  // 重置防重键（测试用）
  function resetDuplicateScore() {
    for (const k in _lastScore) delete _lastScore[k];
  }

  CA.score = { validUndo,
    score,
    undo,
    isDuplicateScore,
    resetDuplicateScore
  };
})();
