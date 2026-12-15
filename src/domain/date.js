// src/domain/date.js - 本地日期处理
(function() {
  'use strict';

  const CA = window.CA = window.CA || {};

  // 获取本地 YYYY-MM-DD
  function getLocalDate(date) {
    const d = date || new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + day;
  }

  // 判断日期是否变化
  function isDateChanged(state, dateStr) {
    return state.date !== dateStr;
  }

  // 跨日处理：清空日状态，保留积分
  function rollDay(state, newDateStr) {
    if (state.date === newDateStr) {
      return { ok: false, state, changed: false };
    }
    const newState = JSON.parse(JSON.stringify(state));
    newState.date = newDateStr;
    newState.onLeave = [];
    newState.drawn = [];
    newState.lastDraw = null;
    newState.undo = null;
    newState.revision = (newState.revision || 0) + 1;
    newState.updatedAt = new Date().toISOString();
    return { ok: true, state: newState, changed: true };
  }

  // 时间转分钟
  function timeToMinutes(hhmm) {
    const parts = hhmm.split(':');
    return parseInt(parts[0], 10) * 60 + parseInt(parts[1], 10);
  }

  CA.date = {
    getLocalDate,
    isDateChanged,
    rollDay,
    timeToMinutes
  };
})();
