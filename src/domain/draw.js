// src/domain/draw.js - 随机点名
(function() {
  'use strict';

  const CA = window.CA = window.CA || {};

  // 计算候选集合
  // 候选 = 当前名单 ID - 今日请假 ID - 本轮已抽 ID
  function getCandidates(state, classData) {
    const allIds = classData.students.map(s => s.id);
    const onLeave = new Set(state.onLeave || []);
    const drawn = new Set(state.drawn || []);
    return allIds.filter(id => !onLeave.has(id) && !drawn.has(id));
  }

  // 抽取一人
  // randomFn: 返回 [0,1) 的随机数函数
  function draw(state, classData, randomFn) {
    const candidates = getCandidates(state, classData);
    if (candidates.length === 0) {
      return { ok: false, error: '无候选人', candidates };
    }
    const idx = Math.floor(randomFn() * candidates.length);
    const selectedId = candidates[idx];
    const newState = JSON.parse(JSON.stringify(state));
    newState.drawn = (newState.drawn || []).concat([selectedId]);
    newState.lastDraw = selectedId;
    newState.revision = (newState.revision || 0) + 1;
    newState.updatedAt = new Date().toISOString();
    return { ok: true, state: newState, selectedId, candidates };
  }

  // 开始新一轮：清空已抽集合和结果
  function nextRound(state) {
    const newState = JSON.parse(JSON.stringify(state));
    newState.drawn = [];
    newState.lastDraw = null;
    newState.revision = (newState.revision || 0) + 1;
    newState.updatedAt = new Date().toISOString();
    return { ok: true, state: newState };
  }

  // 检查点名状态
  function getDrawStatus(state, classData) {
    const allIds = classData.students.map(s => s.id);
    const onLeave = new Set(state.onLeave || []);
    const drawn = new Set(state.drawn || []);
    const candidates = allIds.filter(id => !onLeave.has(id) && !drawn.has(id));
    const onLeaveCount = allIds.filter(id => onLeave.has(id)).length;

    if (allIds.length === 0) {
      return { status: 'no_students', candidates: [], canDraw: false, message: '暂无学生' };
    }
    if (candidates.length === 0 && onLeaveCount === allIds.length) {
      return { status: 'all_leave', candidates: [], canDraw: false, message: '今日无人可抽' };
    }
    if (candidates.length === 0 && onLeaveCount < allIds.length) {
      return { status: 'round_end', candidates: [], canDraw: false, message: '本轮已结束', lastDraw: state.lastDraw };
    }
    if (state.lastDraw && candidates.length > 0) {
      return { status: 'has_result', candidates, canDraw: true, canRedraw: true, message: '再抽一人' };
    }
    if (candidates.length === 1) {
      return { status: 'single_candidate', candidates, canDraw: true, canRedraw: false, message: '随机点名' };
    }
    return { status: 'ready', candidates, canDraw: true, canRedraw: false, message: '随机点名' };
  }

  CA.draw = {
    getCandidates,
    draw,
    nextRound,
    getDrawStatus
  };
})();
