// src/domain/schedule.js - 课表与作息
(function() {
  'use strict';

  const CA = window.CA = window.CA || {};

  // 获取今日课堂信息
  // now: Date 对象（可注入用于测试）
  function getCurrentSchedule(classData, now) {
    const date = now || new Date();
    const dayOfWeek = date.getDay(); // 0=周日, 1=周一...5=周五
    const currentMinutes = date.getHours() * 60 + date.getMinutes();

    const result = {
      dayOfWeek,
      hasSchedule: false,
      currentClass: null,
      nextClass: null,
      status: 'no_classes',
      progress: 0
    };

    // 周末或无课表
    if (dayOfWeek === 0 || dayOfWeek === 6) {
      result.status = 'weekend';
      return result;
    }

    const weekKey = String(dayOfWeek);
    const subjects = classData.week[weekKey];
    if (!subjects || !Array.isArray(subjects) || !subjects.some(Boolean)) {
      result.status = 'no_classes';
      return result;
    }

    result.hasSchedule = true;
    const periods = classData.periods;

    // 查找当前课程
    let currentIdx = -1;
    for (let i = 0; i < periods.length; i++) {
      const start = CA.date.timeToMinutes(periods[i].start);
      const end = CA.date.timeToMinutes(periods[i].end);
      if (subjects[i] && currentMinutes >= start && currentMinutes < end) {
        currentIdx = i;
        break;
      }
    }

    // 查找下一节课
    let nextIdx = -1;
    for (let i = 0; i < periods.length; i++) {
      const start = CA.date.timeToMinutes(periods[i].start);
      if (subjects[i] && currentMinutes < start) {
        nextIdx = i;
        break;
      }
    }

    if (currentIdx >= 0) {
      const period = periods[currentIdx];
      const subject = subjects[currentIdx] || '';
      const startMin = CA.date.timeToMinutes(period.start);
      const endMin = CA.date.timeToMinutes(period.end);
      const progress = (currentMinutes - startMin) / (endMin - startMin);
      result.currentClass = {
        subject: subject || '空课',
        label: period.label,
        start: period.start,
        end: period.end,
        progress: Math.round(progress * 100)
      };
      result.status = 'in_class';

      // 下一节课
      if (nextIdx >= 0 && nextIdx > currentIdx) {
        const nextPeriod = periods[nextIdx];
        result.nextClass = {
          subject: subjects[nextIdx] || '',
          label: nextPeriod.label,
          start: nextPeriod.start,
          end: nextPeriod.end
        };
      } else {
        result.nextClass = null;
      }
    } else if (nextIdx >= 0) {
      // 课间或课前
      result.status = !subjects.slice(0,nextIdx).some(Boolean) ? 'before_class' : 'break';
      const period = periods[nextIdx];
      result.nextClass = {
        subject: subjects[nextIdx] || '',
        label: period.label,
        start: period.start,
        end: period.end
      };
    } else {
      // 今天课程已结束
      result.status = 'ended';
      result.currentClass = null;
      result.nextClass = null;
    }

    return result;
  }

  // 构建周课表视图数据
  function buildWeekView(classData) {
    const days = ['周一', '周二', '周三', '周四', '周五'];
    const weekKeys = ['1', '2', '3', '4', '5'];
    const rows = classData.periods.map((period, idx) => {
      const row = { label: period.label, start: period.start, end: period.end, cells: [] };
      weekKeys.forEach(k => {
        const subject = classData.week[k] && classData.week[k][idx] || '';
        row.cells.push({ day: days[weekKeys.indexOf(k)], subject: subject || '空课' });
      });
      return row;
    });
    return rows;
  }

  // 构建作息表视图数据
  function buildScheduleView(classData) {
    return classData.periods.map(p => ({
      label: p.label,
      start: p.start,
      end: p.end
    }));
  }

  CA.schedule = {
    getCurrentSchedule,
    buildWeekView,
    buildScheduleView
  };
})();
