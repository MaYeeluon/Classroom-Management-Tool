// src/ui/draw.js - 点名动画
(function() {
  'use strict';

  const CA = window.CA = window.CA || {};

  // 播放点名动画：先快后慢轮换 8 次，共约 1100ms，停在已保存结果
  // namePool: 轮换展示的姓名池
  // selectedId: 最终选中的学生 ID
  // onComplete: 动画结束回调
  function playDrawAnimation(app, namePool, selectedId, onComplete) {
    const drawPanel = document.getElementById('draw-panel');
    if (!drawPanel) { if (onComplete) onComplete(); return; }

    // 减少动态效果偏好：直接显示结果，取消轮播
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) {
      if (onComplete) onComplete();
      return;
    }

    const classData = window.__CLASS_DATA__;
    const selected = classData.students.find(s => s.id === selectedId);
    const selectedName = selected ? CA.roster.getDisplayName(selected,classData,CA.roster.findDuplicateNames(classData).needCode) : '';

    // 锁定操作
    if (app) app.dataset.locked = 'true';

    // 创建动画覆盖层
    let animEl = drawPanel.querySelector('.draw-anim');
    if (!animEl) {
      animEl = document.createElement('div');
      animEl.className = 'draw-anim';
      drawPanel.appendChild(animEl);
    }

    // 先快后慢的节奏：8 次轮换，总计约 1100ms
    const intervals = [60, 70, 90, 110, 140, 170, 200, 240];
    const pool = namePool && namePool.length > 0 ? namePool : [selectedName];

    let count = 0;
    let poolIdx = Math.floor(Math.random() * pool.length);

    function tick() { if(!animEl.isConnected)return;
      if (count >= intervals.length) {
        // 动画结束：清除覆盖层，解锁操作
        if (animEl.parentNode) animEl.parentNode.removeChild(animEl);
        if (app) delete app.dataset.locked;
        if (onComplete) onComplete();
        return;
      }
      // 轮换显示姓名
      if (count === intervals.length - 1) {
        // 最后一次停在已保存结果
        animEl.textContent = selectedName;
      } else {
        poolIdx = (poolIdx + 1) % pool.length;
        const id = pool[poolIdx];
        const s = classData.students.find(st => st.id === id);
        animEl.textContent = s ? s.name : String(id);
      }
      const delay = intervals[count];
      count++;
      setTimeout(tick, delay);
    }

    tick();
  }

  CA.ui.draw = { playDrawAnimation };
})();
