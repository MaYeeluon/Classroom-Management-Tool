// src/storage/backup.js - 备份导出与恢复
(function() {
  'use strict';

  const CA = window.CA = window.CA || {};

  // 导出备份
  function exportBackup(state, classData) {
    const backup = {
      format: 'classroom-backup',
      version: 1,
      exportedAt: new Date().toISOString(),
      state: {
        date: state.date,
        points: state.points,
        groupPoints: state.groupPoints,
        onLeave: state.onLeave,
        drawn: state.drawn,
        lastDraw: state.lastDraw,
        schemaVersion: state.schemaVersion,
        classId: state.classId,
        termId: state.termId,
        revision: state.revision,
        updatedAt: state.updatedAt,
        roster: state.roster,
        groups: state.groups,
        undo: state.undo
      }
    };
    return JSON.stringify(backup, null, 2);
  }

  // 生成文件名
  function getBackupFilename(state) {
    const now = new Date();
    const ts = now.getFullYear() +
      String(now.getMonth() + 1).padStart(2, '0') +
      String(now.getDate()).padStart(2, '0') + '_' +
      String(now.getHours()).padStart(2, '0') +
      String(now.getMinutes()).padStart(2, '0');
    return 'backup_' + state.classId + '_' + state.termId + '_' + ts + '.json';
  }

  // 校验备份
  function validateBackup(text) {
    if (!text || typeof text !== 'string') {
      return { ok: false, error: '备份内容为空' };
    }
    // 限制 5MB
    if (text.length > 5 * 1024 * 1024) {
      return { ok: false, error: '备份文件超过 5MB 限制' };
    }
    let data;
    try {
      data = JSON.parse(text);
    } catch (e) {
      return { ok: false, error: 'JSON 解析失败' };
    }
    if (!data || data.format !== 'classroom-backup') {
      return { ok: false, error: '格式不正确' };
    }
    if (data.version !== 1) {
      return { ok: false, error: '版本不支持' };
    }
    const s = data.state;
    if (!s || typeof s !== 'object') {
      return { ok: false, error: '状态数据无效' };
    }
    if (s.schemaVersion !== 1) {
      return { ok: false, error: '状态版本不支持' };
    }
    if (typeof s.classId !== 'string' || !/^[a-zA-Z0-9_-]+$/.test(s.classId)) {
      return { ok: false, error: '班级 ID 无效' };
    }
    if (typeof s.termId !== 'string' || !/^[a-zA-Z0-9_-]+$/.test(s.termId)) {
      return { ok: false, error: '学期 ID 无效' };
    }
    if (typeof s.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s.date)) {
      return { ok: false, error: '日期格式无效' };
    }
    if (typeof s.points !== 'object' || s.points === null) {
      return { ok: false, error: '积分数据无效' };
    }
    if (typeof s.groupPoints !== 'object' || s.groupPoints === null) {
      return { ok: false, error: '组积分数据无效' };
    }
    // 检查整数
    for (const id in s.points) {
      if (!Number.isInteger(s.points[id])) {
        return { ok: false, error: '积分必须为整数' };
      }
    }
    for (const id in s.groupPoints) {
      if (!Number.isInteger(s.groupPoints[id])) {
        return { ok: false, error: '组积分必须为整数' };
      }
    }
    if (!Array.isArray(s.onLeave) || !Array.isArray(s.drawn)) {
      return { ok: false, error: '集合数据无效' };
    }
    const bad={ok:false,error:'备份的日期、名单或分数不完整'};
    const id=x=>typeof x==='string' && /^[a-zA-Z0-9_-]+$/.test(x) && !(x in Object.prototype) && x!=='prototype' && x!=='__ungrouped__';
    if(!id(s.classId)||!id(s.termId)||!Number.isSafeInteger(s.revision)||s.revision<0||!Number.isFinite(Date.parse(s.updatedAt))||!Number.isFinite(Date.parse(s.date))||new Date(s.date).toISOString().slice(0,10)!==s.date)return bad;
    if(!Array.isArray(s.roster)||!Array.isArray(s.groups)||Array.isArray(s.points)||Array.isArray(s.groupPoints))return bad;
    for(const [rows,map] of [[s.roster,s.points],[s.groups,s.groupPoints]]){
      if(rows.some(x=>!x||!id(x.id)||typeof x.name!=='string'||!Object.hasOwn(map,x.id))||new Set(rows.map(x=>x.id)).size!==rows.length)return bad;
      if(Object.keys(map).some(k=>!id(k)||!Number.isSafeInteger(map[k])))return bad;
    }
    if(Object.values(s.groupPoints).some(n=>n<0)||s.roster.some(x=>x.groupId!=null&&!s.groups.some(g=>g.id===x.groupId)))return bad;
    for(const a of [s.drawn,s.onLeave])if(new Set(a).size!==a.length||a.some(k=>!s.roster.some(x=>x.id===k)))return bad;
    if(s.lastDraw!==null&&(!s.drawn.includes(s.lastDraw)||s.onLeave.includes(s.lastDraw)))return bad;
    return { ok: true, data };
  }

  // 预览备份信息
  function previewBackup(backupData, currentClassData) {
    const s = backupData.state;
    const backupRoster = s.roster || [];
    const currentIds = new Set(currentClassData.students.map(st => st.id));
    const backupIds = new Set(backupRoster.map(st => st.id));
    let matched = 0, added = 0, removed = 0;
    backupIds.forEach(id => {
      if (currentIds.has(id)) matched++;
      else removed++;
    });
    currentIds.forEach(id => {
      if (!backupIds.has(id)) added++;
    });
    return {
      date: s.date,
      studentCount: backupRoster.length,
      matched: matched,
      added: added,
      removed: removed,
      classId: s.classId,
      termId: s.termId
    };
  }

  CA.backup = {
    exportBackup,
    getBackupFilename,
    validateBackup,
    previewBackup
  };
})();
