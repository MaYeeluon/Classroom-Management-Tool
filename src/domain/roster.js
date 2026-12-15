// src/domain/roster.js - 名单校验与分组
(function() {
  'use strict';

  const CA = window.CA = window.CA || {};

  // 校验班级数据，返回 {ok, errors, data}
  function validateClassData(data) {
    const errors = [];
    for(const id of [data?.classId,data?.termId,...['groups','students','periods'].flatMap(k=>Array.isArray(data?.[k])?data[k].map(o=>o?.id):[])])
      if(typeof id!=='string'||id in Object.prototype||id==='prototype'||id==='__ungrouped__')return {ok:false,errors:['编号缺失或为保留字']};
    if (!data || typeof data !== 'object') {
      return { ok: false, errors: ['数据无效'], data: null };
    }
    if (data.schemaVersion !== 1) {
      errors.push('schemaVersion 必须为 1');
    }
    if (!data.classId || !/^[a-zA-Z0-9_-]+$/.test(data.classId)) {
      errors.push('classId 无效');
    }
    if (!data.termId || !/^[a-zA-Z0-9_-]+$/.test(data.termId)) {
      errors.push('termId 无效');
    }
    if (!data.className || typeof data.className !== 'string') {
      errors.push('className 无效');
    }
    if (!Array.isArray(data.groups)) {
      errors.push('groups 必须为数组');
    } else {
      const groupIds = new Set();
      data.groups.forEach((g, i) => {
        if (!g.id || !/^[a-zA-Z0-9_-]+$/.test(g.id)) {
          errors.push('组 ' + i + ' ID 无效');
        }
        if (groupIds.has(g.id)) {
          errors.push('组 ID 重复: ' + g.id);
        }
        groupIds.add(g.id);
        if (!g.name || typeof g.name !== 'string') {
          errors.push('组 ' + i + ' 名称无效');
        }
      });
    }
    if (!Array.isArray(data.students)) {
      errors.push('students 必须为数组');
    } else {
      const studentIds = new Set();
      data.students.forEach((s, i) => {
        if (!s.id || !/^[a-zA-Z0-9_-]+$/.test(s.id)) {
          errors.push('学生 ' + i + ' ID 无效');
        }
        if (studentIds.has(s.id)) {
          errors.push('学生 ID 重复: ' + s.id);
        }
        studentIds.add(s.id);
        if (!s.name || typeof s.name !== 'string') {
          errors.push('学生 ' + i + ' 名称无效');
        }
        if (s.groupId !== null && s.groupId !== undefined) {
          // 组引用校验在 groups 校验后
        }
      });
      // 检查组引用
      if (data.groups && Array.isArray(data.groups)) {
        const groupIds = new Set(data.groups.map(g => g.id));
        data.students.forEach((s, i) => {
          if (s.groupId !== null && s.groupId !== undefined && !groupIds.has(s.groupId)) {
            errors.push('学生 ' + i + ' (' + s.id + ') 引用了未知组: ' + s.groupId);
          }
        });
      }
    }
    if (!Array.isArray(data.periods)) {
      errors.push('periods 必须为数组');
    } else {
      const periodIds = new Set();
      data.periods.forEach((p, i) => {
        if (!p.id || !/^[a-zA-Z0-9_-]+$/.test(p.id)) {
          errors.push('节次 ' + i + ' ID 无效');
        }
        if (periodIds.has(p.id)) {
          errors.push('节次 ID 重复: ' + p.id);
        }
        periodIds.add(p.id);
        if (!p.label || !/^\d{2}:\d{2}$/.test(p.start) || !/^\d{2}:\d{2}$/.test(p.end)) {
          errors.push('节次 ' + i + ' 数据无效');
        }
      });
    }
    if (!data.week || typeof data.week !== 'object') {
      errors.push('week 必须为对象');
    } else {
      for (let k = 1; k <= 5; k++) {
        if (!Array.isArray(data.week[k])) {
          errors.push('week[' + k + '] 必须为数组');
        }
      }
    }
    return { ok: errors.length === 0, errors, data };
  }

  // 按 groups 顺序构建组，每组包含学生列表
  function buildGroups(classData) {
    const groups = classData.groups.map(g => ({
      id: g.id,
      name: g.name,
      students: []
    }));
    const groupMap = {};
    groups.forEach(g => { groupMap[g.id] = g; });
    // 未分组学生
    const ungrouped = { id: '__ungrouped__', name: '未分组', students: [] };
    classData.students.forEach(s => {
      if (s.groupId && groupMap[s.groupId]) {
        groupMap[s.groupId].students.push(s);
      } else {
        ungrouped.students.push(s);
      }
    });
    if (ungrouped.students.length > 0) {
      groups.push(ungrouped);
    }
    return groups;
  }

  // 检测重名，返回需要显示识别码的学生 ID 集合
  function findDuplicateNames(classData) {
    const nameCount = Object.create(null);
    classData.students.forEach(s => {
      nameCount[s.name] = (nameCount[s.name] || 0) + 1;
    });
    const dupNames = new Set();
    for (const name in nameCount) {
      if (nameCount[name] > 1) dupNames.add(name);
    }
    // 返回需要显示识别码的学生
    const needCode = new Set();
    classData.students.forEach(s => {
      if (dupNames.has(s.name)) needCode.add(s.id);
    });
    return { dupNames, needCode };
  }

  // 获取学生显示名（含识别码）
  function getDisplayName(student, classData, needCodeSet) {
    if (needCodeSet && needCodeSet.has(student.id)) {
      // 默认显示 ID 末两位，冲突时延长
      const id = student.id;
      let code = id.replace(/^[a-z]+/, '').replace(/^\d+/, m => m).slice(-2);
      let n=2;
      while(n<Math.max(...classData.students.map(x=>x.id.length)) && classData.students.some(x=>x.id!==id && x.name===student.name && x.id.slice(-n)===id.slice(-n))) n++;
      code=id.slice(-n);
      return student.name + ' [' + code + ']';
    }
    return student.name;
  }

  CA.roster = {
    validateClassData,
    buildGroups,
    findDuplicateNames,
    getDisplayName
  };
})();
