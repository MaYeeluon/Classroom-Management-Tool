// src/storage/local.js - localStorage 读写
(function() {
  'use strict';

  const CA = window.CA = window.CA || {};

  // 生成存储键
  function getStorageKey(classId, termId) {
    return 'classroom:v1:' + classId + ':' + termId;
  }

  // 试写检测：临时键写入、读回、删除
  function testStorage() {
    try {
      const testKey = '__classroom_test_' + Date.now();
      localStorage.setItem(testKey, '1');
      const val = localStorage.getItem(testKey);
      localStorage.removeItem(testKey);
      return { ok: val === '1' };
    } catch (e) {
      return { ok: false, error: e.message };
    }
  }

  // 读取状态
  function load(classId, termId) {
    try {
      const key = getStorageKey(classId, termId);
      const raw = localStorage.getItem(key);
      if (!raw) return { ok: false, notFound: true };
      const state = JSON.parse(raw);
      return { ok: true, state };
    } catch (e) {
      return { ok: false, error: e.message, corrupt: true };
    }
  }

  // 写入状态
  function save(state) {
    try {
      const key = getStorageKey(state.classId, state.termId);
      localStorage.setItem(key, JSON.stringify(state));
      return { ok: true };
    } catch (e) {
      return { ok: false, error: e.message };
    }
  }

  // 删除状态
  function remove(classId, termId) {
    try {
      const key = getStorageKey(classId, termId);
      localStorage.removeItem(key);
      return { ok: true };
    } catch (e) {
      return { ok: false, error: e.message };
    }
  }

  CA.storage = {
    getStorageKey,
    testStorage,
    load,
    save,
    remove
  };
})();
