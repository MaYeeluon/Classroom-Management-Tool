(()=>{
'use strict';
const CA=window.CA, app=document.getElementById('app'), data=window.__CLASS_DATA__;
const by=id=>document.getElementById(id);
const toast=document.createElement('div');
toast.className='notice';toast.hidden=true;toast.setAttribute('role','status');document.body.append(toast);
let timer;
CA.notice=msg=>{toast.textContent=msg;toast.hidden=false;clearTimeout(timer);timer=setTimeout(()=>toast.hidden=true,3600)};
const clock=()=>new Date().toTimeString().slice(0,5);
function start(){
  // 课表异常不阻止课堂操作
  const hh=/^([01]\d|2[0-3]):[0-5]\d$/;
  const periods=data.periods;
  if(!Array.isArray(periods)||periods.some((p,i)=>!p||!hh.test(p.start)||!hh.test(p.end)||p.start>=p.end||i&&periods[i-1].end>p.start))data.periods=[];
  data.week=Object.fromEntries([1,2,3,4,5].map(d=>[d,data.periods.map((_,i)=>typeof data.week?.[d]?.[i]==='string'?data.week[d][i]:'')]));
  const check=CA.roster.validateClassData(data);
  if(!check.ok){app.textContent='班级数据校验失败：'+check.errors.join('，');return}
  const key=CA.storage.getStorageKey(data.classId,data.termId);
  let raw=null,temp=false,corrupt=false,saved=false,loaded=null,accessible=true;
  try{
    raw=localStorage.getItem(key);
    if(raw!==null){
      const obj=JSON.parse(raw);
      const check=CA.backup.validateBackup(JSON.stringify({format:'classroom-backup',version:1,state:obj}));
      if(!check.ok||obj.classId!==data.classId||obj.termId!==data.termId)throw Error('invalid');
      loaded=obj;
    }
  }catch(e){if(raw!==null)corrupt=true;else accessible=false}
  const writable=accessible&&CA.storage.testStorage().ok;
  let state=loaded?CA.state.reconcileRoster(loaded,data):CA.state.createInitialState(data);
  if(state.date!==CA.date.getLocalDate())state=CA.date.rollDay(state,CA.date.getLocalDate()).state;
  const ctx={classData:data,state,dispatch,checkDate:sync,storageOk:true};
  function status(){
    by('bottom-status').textContent=temp?'仅本次使用 · 未持久保存，请在关闭前导出':saved?'已保存到本机':loaded?'已载入本机记录':'本机暂无记录，可恢复备份或从零开始';
  }
  function render(){CA.ui.home.render(app,ctx);status()}
  function modal(msg,options){
    const dialog=document.createElement('dialog');dialog.className='recovery';
    const p=document.createElement('p');p.textContent=msg;dialog.append(p);
    dialog.oncancel=e=>e.preventDefault();
    for(const [label,fn] of options){
      const b=document.createElement('button');b.textContent=label;
      b.onclick=()=>{dialog.close();dialog.remove();fn()};dialog.append(b)
    }
    document.body.append(dialog);dialog.showModal();
  }
  function closePanels(){for(const f of ['leave','backup','schedule'])CA.ui[f].close()}
  function persist(result,cmd){
    const next=result.state;
    if(!temp){
      try{
        if(localStorage.getItem(key)!==raw){
          modal('另一窗口已更改记录，已停止覆盖。',[['重新载入',()=>location.reload()],['取消本次操作',()=>{}]]);
          return {ok:false}
        }
        if(!CA.storage.save(next).ok)throw Error('write');
        raw=JSON.stringify(next);saved=true;
      }catch(e){
        modal('未保存。此前的记录没有改变。取消后可在数据备份中导出。',[
          ['重试',()=>{if(next.date===CA.date.getLocalDate())persist(result,cmd);else sync()}],
          ['取消本次操作',()=>{CA.score.resetDuplicateScore();by('bottom-status').textContent='未保存，请重新操作或导出备份'}]]);
        return {ok:false}
      }
    }
    const u=cmd.type==='UNDO'?ctx.state.undo:cmd.type==='SCORE'?next.undo:null;
    ctx.state=next;
    if(u){
      CA.ui.home.refreshScores(app,ctx);status();
      const target=app.querySelector(u.kind==='group'?'.group-card[data-group-id="'+u.targetId+'"] .group-score':'.student-row[data-student-id="'+u.targetId+'"] .student-score');
      const delta=(u.after-u.before)*(cmd.type==='UNDO'?-1:1);
      if(target&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
        target.animate([{opacity:.4,transform:'translateY(4px)'},{opacity:1,transform:'none'}],180);
        const tag=document.createElement('span');tag.className='delta-float';tag.textContent=delta>0?'+1':'−1';
        const pos=target.getBoundingClientRect();Object.assign(tag.style,{position:'fixed',left:pos.left+'px',top:(pos.top-11)+'px',color:delta>0?'#006949':'#b92741'});
        document.body.append(tag);setTimeout(()=>tag.remove(),540)
      }
      if(cmd.type==='UNDO'){CA.score.resetDuplicateScore();CA.notice('已撤销')}
    }else{
      if(cmd.type==='LEAVE_BATCH'||cmd.type==='RESTORE'||cmd.type==='ROLL_DAY')closePanels();
      render();
      if(cmd.type==='RESTORE'){CA.score.resetDuplicateScore();CA.notice('已恢复备份')}
      if(cmd.type==='DRAW'){
        const ids=CA.draw.getCandidates(next,data).concat(result.selectedId);
        const finish=()=>{by('draw-panel')?.querySelector('.draw-name')?.setAttribute('role','status');app.querySelector('.draw-btn')?.focus({preventScroll:true})};
        if(ids.length>1)CA.ui.draw.playDrawAnimation(app,ids,result.selectedId,finish);else finish();
      }
    }
    by('bottom-bar').setAttribute('aria-live','polite');
    return result;
  }
  function dispatch(cmd){
    if(cmd.type!=='ROLL_DAY'&&ctx.state.date!==CA.date.getLocalDate()){sync();return {ok:false}}
    if(app.dataset.locked&&cmd.type!=='ROLL_DAY')return {ok:false};
    const result=CA.state.dispatch(ctx.state,cmd,data);
    return result.ok?persist(result,cmd):result
  }
  let minute=clock();
  function sync(){
    if(document.querySelector('dialog[open]'))return;
    if(ctx.state.date!==CA.date.getLocalDate()){
      delete app.dataset.locked;dispatch({type:'ROLL_DAY'});CA.notice('日期已切换，请假与点名已重置，未保存的草稿已取消');return
    }
    if(minute!==clock()){
      minute=clock();
      const tmp=document.createElement('div');CA.ui.home.render(tmp,ctx);
      for(const q of ['.device-date','.today-panel']){
        const old=app.querySelector(q),newNode=tmp.querySelector(q);
        if(old&&newNode)old.replaceWith(newNode)
      }
    }
  }
  render();
  if(corrupt||!writable){
    const temporary=()=>{temp=true;status()};
    function choose(){
      const opts=[['仅本次使用',temporary]];
      if(corrupt)opts.unshift(['导出原始记录',()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([raw]));a.download='原始记录.txt';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);choose()}]);
      modal(corrupt?'原记录损坏，已保护原文。请先导出，再在临时模式恢复备份。':'无法在本机保存，请在离开前导出。',opts);
    }
    choose()
  }
  setInterval(sync,1000);window.addEventListener('focus',sync);document.addEventListener('visibilitychange',sync);
  document.addEventListener('fullscreenchange',()=>app.querySelector('[data-action=toggle-fullscreen]').textContent=document.fullscreenElement?'退出全屏':'全屏');
  let previous;
  document.addEventListener('focusin',e=>{if(app.contains(e.target)&&!e.target.closest('.panel'))previous=e.target});
  new MutationObserver(records=>{
    if(!records.some(r=>r.target.id==='panel-container'))return;
    const panel=app.querySelector('.panel');
    if(panel){panel.role='dialog';panel.setAttribute('aria-modal','true');panel.querySelector('button')?.focus()}
    else if(previous?.isConnected&&document.activeElement===document.body)previous.focus({preventScroll:true})
  }).observe(app,{childList:true,subtree:true});
  document.addEventListener('keydown',e=>{
    if(e.target.matches('[role=button]')&&[' ','Enter'].includes(e.key)){e.preventDefault();e.target.click();return}
    const panel=app.querySelector('.panel');
    if(!panel||e.key!=='Tab')return;
    const all=[...panel.querySelectorAll('input,button')].filter(b=>!b.disabled&&b.getClientRects().length);
    const idx=all.indexOf(document.activeElement);
    if(idx<0||(e.shiftKey?idx===0:idx===all.length-1)){e.preventDefault();all[e.shiftKey?all.length-1:0]?.focus()}
  })
}
start()
})();
