(function(){
'use strict';

/* ================= state ================= */
var KEY='bq_dryboost_v2';
var S={xp:0,day:1,doneDays:[],lastDone:null,streak:0,shots:[],perfect:0,pours:0,photoCount:0,
       art:{blob:0,monk:0,heart:0,rose:0,tulip:0},lang:'en',snd:1,vids:{},
       rem:{on:0,h:7,m:30}};
try{var raw=localStorage.getItem(KEY);if(raw){var o=JSON.parse(raw);for(var k in o)if(o.hasOwnProperty(k))S[k]=o[k];}}catch(e){}
var saveFailed=false;
function save(){
  try{localStorage.setItem(KEY,JSON.stringify(S));saveFailed=false;}
  catch(e){
    if(!saveFailed){saveFailed=true;setTimeout(function(){try{toast(t('savefail'));}catch(e2){}},300);}
  }
}

var L=function(){return S.lang;};
function t(k){return (UI[L()]&&UI[L()][k])||UI.en[k]||k;}
function tx(o){if(o==null)return '';if(typeof o==='string')return o;return o[L()]||o.en||'';}
function $(id){return document.getElementById(id);}
function el(tag,cls,html){var e=document.createElement(tag);if(cls)e.className=cls;if(html!=null)e.innerHTML=html;return e;}
function esc(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');}

/* ================= sound ================= */
var AC=null,audioReady=false;
function initAudio(){
  if(AC)return;
  try{var C=window.AudioContext||window.webkitAudioContext;if(!C)return;AC=new C();audioReady=true;}catch(e){AC=null;}
}
function tone(freq,dur,when,vol,type){
  if(!S.snd||!AC)return;
  try{
    var t0=AC.currentTime+(when||0);
    var osc=AC.createOscillator(),g=AC.createGain();
    osc.type=type||'sine';osc.frequency.setValueAtTime(freq,t0);
    g.gain.setValueAtTime(0.0001,t0);
    g.gain.exponentialRampToValueAtTime(vol||0.16,t0+0.015);
    g.gain.exponentialRampToValueAtTime(0.0001,t0+dur);
    osc.connect(g);g.connect(AC.destination);
    osc.start(t0);osc.stop(t0+dur+0.03);
  }catch(e){}
}
function sfx(name){
  if(!S.snd)return;
  initAudio();
  if(AC&&AC.state==='suspended'){try{AC.resume();}catch(e){}}
  if(!AC)return;
  switch(name){
    case 'tap':    tone(620,.07,0,.09,'triangle');break;
    case 'xp':     tone(740,.1,0,.13);tone(988,.14,.07,.11);break;
    case 'perfect':tone(659,.12,0,.14);tone(880,.12,.09,.14);tone(1175,.22,.18,.12);break;
    case 'level':  [523,659,784,1047].forEach(function(f,i){tone(f,.26,i*.1,.14,'triangle');});break;
    case 'stretch':tone(520,.12,0,.14,'sine');tone(700,.14,.1,.12,'sine');break;
    case 'spin':   tone(360,.18,0,.15,'sawtooth');tone(300,.2,.12,.12,'sawtooth');break;
    case 'stop':   tone(880,.14,0,.15);tone(660,.14,.13,.14);tone(440,.3,.26,.14);break;
    case 'done':   tone(784,.14,0,.14);tone(1047,.26,.11,.13);break;
    case 'err':    tone(220,.18,0,.13,'square');break;
  }
}

/* ================= toast ================= */
var tT;
function toast(m){
  var e=$('toast');e.textContent=m;e.classList.add('show');
  clearTimeout(tT);tT=setTimeout(function(){e.classList.remove('show');},2300);
  try{if(navigator.vibrate)navigator.vibrate(18);}catch(e2){}
}

/* ================= levels / xp ================= */
function lvIdx(){var i=0;for(var j=0;j<LEVELS.length;j++)if(S.xp>=LEVELS[j].x)i=j;return i;}
function renderLv(){
  var i=lvIdx(),cur=LEVELS[i],nx=LEVELS[i+1],pct,txt;
  $('lvlNum').textContent=i+1;
  $('lvlName').textContent=tx(cur.n);
  if(nx){pct=(S.xp-cur.x)/(nx.x-cur.x);txt=S.xp+' XP · '+(nx.x-S.xp)+' → '+tx(nx.n);}
  else{pct=1;txt=S.xp+' XP';}
  $('lvlArc').style.strokeDashoffset=String(132*(1-Math.max(.02,Math.min(1,pct))));
  $('xpTxt').textContent=txt;
  $('streakN').textContent=S.streak;
}
function badgeCount(){var n=0;BADGES.forEach(function(b){if(b.f(S))n++;});return n;}
/* compare against the count we last celebrated, so order of mutation does not matter */
function checkBadges(){
  var now=badgeCount();
  if(S.badgesSeen==null){S.badgesSeen=now;save();return;}
  if(now>S.badgesSeen){
    S.badgesSeen=now;save();
    setTimeout(function(){ANIM.confetti(70);sfx('level');},450);
  }else if(now<S.badgesSeen){S.badgesSeen=now;save();}
}
function addXP(n,msg,snd){
  var before=lvIdx();
  S.xp+=n;save();renderLv();
  if(lvIdx()>before){sfx('level');ANIM.confetti(110);toast(t('levelup')+' '+tx(LEVELS[lvIdx()].n));}
  else{sfx(snd||'xp');if(msg)toast(msg);}
  checkBadges();
}

/* ================= today ================= */
function dayKey(d){d=d||new Date();return d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate();}
function todayKey(){return dayKey();}
function yesterdayKey(){var d=new Date();d.setDate(d.getDate()-1);return dayKey(d);}
/* a streak only survives if the last completed day was today or yesterday */
function normalizeStreak(){
  if(S.streak>0&&S.lastDone&&S.lastDone!==todayKey()&&S.lastDone!==yesterdayKey()){
    S.streak=0;save();
  }
}
function renderToday(){
  var d=Math.min(S.day,28),m=DAYS[d-1];
  $('weekTag').textContent=tx(WEEKS[Math.floor((d-1)/7)]);
  $('dayNum').innerHTML=d+'<small>'+t('of')+' 28</small>';
  $('missionT').textContent=tx(m.t);
  var ul=$('missionL');ul.innerHTML='';
  m.b.forEach(function(x){ul.appendChild(el('li',null,esc(tx(x))));});
  var b=$('doneBtn'),did=(S.lastDone===todayKey());
  b.className='btn '+(did?'btn-done':'btn-pri');
  b.textContent=did?t('donetoday'):t('markdone');
  b.disabled=did;
  var dots=$('dots');dots.innerHTML='';
  for(var j=1;j<=28;j++){
    var e=el('div','dot',String(j));
    if(S.doneDays.indexOf(j)>-1)e.className+=' done';
    if(j===d&&!did)e.className+=' today';
    dots.appendChild(e);
  }
  $('sShots').textContent=S.shots.length;
  $('sPerfect').textContent=S.perfect;
  $('sPours').textContent=S.pours;
  $('sPhotos').textContent=S.photoCount;
  var w=$('badges');w.innerHTML='';
  BADGES.forEach(function(bd){
    w.appendChild(el('div','bdg'+(bd.f(S)?' earned':''),'<i>'+bd.i+'</i>'+esc(tx(bd.n))));
  });
}
$('doneBtn').onclick=function(){
  if(S.lastDone===todayKey())return;
  if(S.doneDays.indexOf(S.day)<0)S.doneDays.push(S.day);
  S.streak=(S.lastDone===yesterdayKey())?S.streak+1:1;
  S.lastDone=todayKey();if(S.day<28)S.day++;
  sfx('done');addXP(50,t('xpday'),'done');save();renderToday();pushReminder();
};

/* ================= lessons ================= */
function renderModules(){
  var w=$('moduleList');w.innerHTML='';
  MODULES.forEach(function(M){
    var d=el('div','acc');
    var body='<p class="lintro">'+esc(tx(M.intro))+'</p>';
    M.secs.forEach(function(s){
      body+='<div class="lsec"><h4>'+esc(tx(s.h))+'</h4>';
      if(s.p)s.p.forEach(function(p){body+='<p>'+tx(p)+'</p>';});
      if(s.li){body+='<ul>';s.li.forEach(function(x){body+='<li>'+tx(x)+'</li>';});body+='</ul>';}
      body+='</div>';
    });
    d.innerHTML='<button class="acchd"><span class="num">'+M.n+'</span>'+
      '<span class="t"><b>'+esc(tx(M.t))+'</b><span>'+esc(tx(M.sub))+'</span></span>'+
      '<span class="chev">▾</span></button><div class="accbody">'+body+'</div>';
    d.querySelector('.acchd').onclick=function(){
      var open=d.classList.contains('open');
      w.querySelectorAll('.acc').forEach(function(x){x.classList.remove('open');});
      if(!open){d.classList.add('open');sfx('tap');}
    };
    w.appendChild(d);
  });
}
function renderCard(){
  var h='<div class="card"><div class="eyebrow">'+t('quickcard')+'</div><table>';
  REF.nums.forEach(function(r){h+='<tr><td>'+esc(tx(r[0]))+'</td><td>'+r[1]+'</td></tr>';});
  h+='</table></div><div class="card">';
  REF.fixes.forEach(function(f){h+='<div class="fix"><b>'+esc(tx(f[0]))+'</b><span>'+esc(tx(f[1]))+'</span></div>';});
  h+='</div>';
  REF.extra.forEach(function(x){h+='<div class="card"><div class="eyebrow">'+esc(tx(x.h))+'</div><p class="sub" style="margin:0">'+tx(x.p)+'</p></div>';});
  $('cardView').innerHTML=h;
}

/* ================= shot ================= */
var F={dose:17.5,yld:35,time:27},taste=null;
function renderShot(){
  $('vDose').textContent=F.dose.toFixed(1);
  $('vYield').textContent=F.yld;
  $('vTime').textContent=F.time;
  $('vRatio').textContent='1 : '+(F.yld/F.dose).toFixed(1);
}
document.querySelectorAll('.stepper button').forEach(function(b){
  b.onclick=function(){
    var f=b.dataset.f,dd=parseFloat(b.dataset.d),lim={dose:[5,30],yld:[5,90],time:[5,70]}[f];
    F[f]=Math.max(lim[0],Math.min(lim[1],F[f]+dd));
    if(f==='dose')F[f]=Math.round(F[f]*2)/2;
    sfx('tap');renderShot();
  };
});
document.querySelectorAll('.taste [data-t]').forEach(function(b){
  b.onclick=function(){
    document.querySelectorAll('.taste [data-t]').forEach(function(x){x.classList.remove('sel');});
    b.classList.add('sel');taste=b.dataset.t;sfx('tap');
  };
});
var VERD={
 sourFast:{en:['Under-extracted','Grind two steps finer. Fast and sour together is a clear signal — water is rushing through.','Sour means the water did not pull enough out of the coffee.'],
           ar:['استخلاص ناقص','اطحن درجتين أرق. بزربة وحامضة بجوج إشارة واضحة — الما كيدوز بزربة.','الحامضة معناها الما ما خرّجش كفاية من القهوة.']},
 sour:{en:['Under-extracted','Grind one step finer. If the collar will not move, add 0.5 g to the dose instead.','Sour means the water did not pull enough out of the coffee.'],
       ar:['استخلاص ناقص','اطحن درجة أرق. إلا الطوق ما بغاش يدور، زيد ٠٫٥ غ للجرعة عوض.','الحامضة معناها الما ما خرّجش كفاية من القهوة.']},
 bitSlow:{en:['Over-extracted','Grind two steps coarser. Slow and bitter means the water sat too long on the coffee.','Bitter means the water took too much, including the harsh parts.'],
          ar:['استخلاص زائد','اطحن درجتين أخشن. بشوية ومرة معناها الما قعد بزاف على القهوة.','المرة معناها الما خدا بزاف، بما فيه الحوايج الخشنة.']},
 bitter:{en:['Over-extracted','Grind one step coarser. If the collar will not move, stop the shot 2 g earlier.','Bitter means the water took too much, including the harsh parts.'],
         ar:['استخلاص زائد','اطحن درجة أخشن. إلا الطوق ما بغاش يدور، وقّف القهوة ٢ غ قبل.','المرة معناها الما خدا بزاف، بما فيه الحوايج الخشنة.']},
 perfect:{en:['Locked in','This is your setting. Mark the grinder right now and do not touch it for the rest of the day.','Sweet, in time, textbook ratio.'],
          ar:['مضبوطة','هادي هي الدرجة ديالك. علّم المطحنة دابا وما تقيسهاش باقي النهار.','حلوة، فالوقت، والنسبة مثالية.']},
 goodFast:{en:['Tastes good, runs fast','Nudge one step finer and taste again. You may find more sweetness still.','A slower shot usually tastes rounder.'],
           ar:['مذاقها مزيان ولكن بزربة','اطحن درجة أرق ودوق عاود. ممكن تلقا حلاوة أكثر.','القهوة الأبطأ غالبا مذاقها أكمل.']},
 goodSlow:{en:['Tastes good, runs slow','Nudge one step coarser and taste again. Watch for bitterness creeping in.','You are close to over-extracting.'],
           ar:['مذاقها مزيان ولكن بشوية','اطحن درجة أخشن ودوق عاود. انتبه للمرارة اللي ممكن تجي.','راك قريب من الاستخلاص الزائد.']},
 good:{en:['Good shot','Timing is right. Try pulling the ratio towards 1:2 and taste the difference.','Small ratio changes shift sweetness more than people expect.'],
       ar:['قهوة مزيانة','الوقت مزيان. جرّب تقرّب النسبة ل ١:٢ ودوق الفرق.','تغييرات صغيرة فالنسبة كتبدل الحلاوة أكثر مما كيتوقعو الناس.']}
};
$('logBtn').onclick=function(){
  if(!taste){sfx('err');toast(t('picktaste'));return;}
  var tm=F.time,r=F.yld/F.dose,fast=tm<23,slow=tm>32,inT=!fast&&!slow,key,cls,perfect=false;
  if(taste==='sour'){key=fast?'sourFast':'sour';cls='warn';}
  else if(taste==='bitter'){key=slow?'bitSlow':'bitter';cls='bad';}
  else if(inT&&r>=1.8&&r<=2.3){key='perfect';cls='good';perfect=true;}
  else if(fast){key='goodFast';cls='warn';}
  else if(slow){key='goodSlow';cls='warn';}
  else{key='good';cls='good';}
  var v=VERD[key][L()]||VERD[key].en;
  $('verdictBox').innerHTML='<div class="verdict '+cls+'"><h3>'+esc(v[0])+'</h3><p>'+esc(v[1])+'</p><div class="why">'+esc(v[2])+'</div></div>';
  S.shots.unshift({d:F.dose,y:F.yld,t:F.time,ta:taste,p:perfect});
  if(S.shots.length>40)S.shots.pop();
  if(perfect)S.perfect++;
  addXP(perfect?25:10,perfect?t('xpperfect'):t('xpshot'),perfect?'perfect':'xp');
  save();renderLog();renderToday();
};
function renderLog(){
  if(!S.shots.length){$('logCard').style.display='none';return;}
  $('logCard').style.display='';
  var ul=$('logList');ul.innerHTML='';
  S.shots.slice(0,6).forEach(function(s){
    var c=s.ta==='good'?'var(--good)':s.ta==='sour'?'var(--sour)':'var(--bitter)';
    var lab=s.p?('<b>'+t('perfect')+'</b>'):(s.ta==='good'?t('sweet'):s.ta==='sour'?t('sour'):t('bitter'));
    ul.appendChild(el('li',null,'<span class="pip" style="background:'+c+'"></span>'+lab+
      '<span class="nums">'+s.d+' → '+s.y+' g · '+s.t+'s</span>'));
  });
}

/* ================= milk timer ================= */
var DRINKS_T={cap:{s:5,tot:24},latte:{s:3,tot:21},flat:{s:2,tot:18}};
var drink='cap',tInt=null,elp=0,CIRC=603;
function renderCues(){
  var w=$('milkCues');w.innerHTML='';
  MILKCUES.forEach(function(c){w.appendChild(el('div','cue','<b>'+esc(tx(c.t))+'</b><span>'+esc(tx(c.d))+'</span>'));});
}
function setRing(p,c){var e=$('prog');e.style.strokeDashoffset=String(CIRC*(1-Math.max(0,Math.min(1,p))));e.setAttribute('stroke',c);}
function stopSteam(){
  clearInterval(tInt);tInt=null;elp=0;
  $('phase').textContent=t('ready');$('phaseSub').textContent=t('readysub');$('tsec').textContent='';
  setRing(0,'#E0A458');
  $('steamBtn').textContent=t('startsteam');$('steamBtn').className='btn btn-pri';
}
$('steamBtn').onclick=function(){
  if(tInt){stopSteam();return;}
  initAudio();if(AC&&AC.state==='suspended'){try{AC.resume();}catch(e){}}
  var D=DRINKS_T[drink];elp=0;
  $('steamBtn').textContent=t('stopsteam');$('steamBtn').className='btn btn-ghost';
  var last='',startedAt=Date.now();
  tInt=setInterval(function(){
    /* read the real clock: a throttled or backgrounded tab must not slow the timer down */
    elp=(Date.now()-startedAt)/1000;
    var ph,sub,col,snd;
    if(elp<=D.s){ph=t('stretch');sub=t('stretchsub');col='#E0C341';snd='stretch';}
    else if(elp<=D.tot){ph=t('spin');sub=t('spinsub');col='#E0A458';snd='spin';}
    else if(elp<=D.tot+8){ph=t('groom');sub=t('groomsub');col='#7FB069';snd='stop';}
    else{toast(t('pournow'));stopSteam();return;}
    if(ph!==last){last=ph;sfx(snd);try{if(navigator.vibrate)navigator.vibrate(snd==='spin'?[30,60,30]:40);}catch(e){}}
    $('phase').textContent=ph;$('phaseSub').textContent=sub;
    $('tsec').textContent=elp.toFixed(1)+'s'+(snd==='spin'?' · '+t('stopat')+' '+D.tot+'s':'');
    setRing(elp/(D.tot+8),col);
  },100);
};
document.querySelectorAll('#drinkSeg button').forEach(function(b){
  b.onclick=function(){
    document.querySelectorAll('#drinkSeg button').forEach(function(x){x.classList.remove('sel');});
    b.classList.add('sel');drink=b.dataset.d;sfx('tap');stopSteam();
  };
});

/* ================= art ladder ================= */
function unlocked(i){return i===0||S.art[ART[i-1].k]>=5;}
function renderLadder(){
  var w=$('ladderView');w.innerHTML='';
  ART.forEach(function(a,i){
    var ok=unlocked(i),hits=S.art[a.k]||0;
    var d=el('div','acc'+(ok?'':' locked'));
    d.innerHTML='<button class="acchd"><span class="cupart"><svg viewBox="0 0 48 48" width="38" height="38">'+a.svg+'</svg></span>'+
      '<span class="t"><b>'+esc(tx(a.n))+'</b><span>'+(ok?esc(tx(a.sub))+' · '+hits+'/5':esc(t('locked')))+'</span>'+
      (ok?'<span class="minibar"><span class="minifill" style="width:'+Math.min(100,hits/5*100)+'%"></span></span>':'')+'</span>'+
      '<span class="chev">'+(ok?'▾':'🔒')+'</span></button>'+
      '<div class="accbody"><ol>'+a.steps.map(function(s){return '<li>'+tx(s)+'</li>';}).join('')+'</ol>'+
      '<div class="twobtn"><button class="hit">'+esc(t('landed'))+'</button><button class="miss">'+esc(t('practice'))+'</button></div></div>';
    if(ok){
      d.querySelector('.acchd').onclick=function(){
        var open=d.classList.contains('open');
        w.querySelectorAll('.acc').forEach(function(x){x.classList.remove('open');});
        if(!open){d.classList.add('open');sfx('tap');}
      };
      d.querySelector('.hit').onclick=function(ev){
        ev.stopPropagation();
        var wasNext=unlocked(i+1);
        S.art[a.k]=(S.art[a.k]||0)+1;S.pours++;
        addXP(20,t('landedxp'),'perfect');save();
        var nowNext=!!ART[i+1]&&S.art[a.k]>=5;
        renderLadder();renderToday();
        var nd=w.querySelectorAll('.acc')[i];if(nd)nd.classList.add('open');
        if(nowNext&&!wasNext)setTimeout(function(){sfx('level');toast(t('unlocked')+' '+tx(ART[i+1].n));},700);
      };
      d.querySelector('.miss').onclick=function(ev){
        ev.stopPropagation();S.pours++;addXP(5,t('keepgoing'));save();renderToday();
      };
    }
    w.appendChild(d);
  });
}

/* ================= photos (IndexedDB) ================= */
var DB=null;
function openDB(){
  return new Promise(function(res,rej){
    if(DB)return res(DB);
    try{
      var rq=indexedDB.open('bq_photos',1);
      rq.onupgradeneeded=function(e){
        var db=e.target.result;
        if(!db.objectStoreNames.contains('p'))db.createObjectStore('p',{keyPath:'id'});
      };
      rq.onsuccess=function(e){DB=e.target.result;res(DB);};
      rq.onerror=function(){rej(rq.error);};
    }catch(e){rej(e);}
  });
}
function dbPut(rec){return openDB().then(function(db){return new Promise(function(res,rej){
  var tr=db.transaction('p','readwrite');tr.objectStore('p').put(rec);
  tr.oncomplete=function(){res();};tr.onerror=function(){rej(tr.error);};});});}
function dbAll(){return openDB().then(function(db){return new Promise(function(res,rej){
  var out=[],tr=db.transaction('p','readonly'),rq=tr.objectStore('p').openCursor();
  rq.onsuccess=function(e){var c=e.target.result;if(c){out.push(c.value);c.continue();}else res(out);};
  rq.onerror=function(){rej(rq.error);};});});}
function dbDel(id){return openDB().then(function(db){return new Promise(function(res,rej){
  var tr=db.transaction('p','readwrite');tr.objectStore('p').delete(id);
  tr.oncomplete=function(){res();};tr.onerror=function(){rej(tr.error);};});});}

function compress(file){
  return new Promise(function(res,rej){
    var fr=new FileReader();
    fr.onload=function(){
      var img=new Image();
      img.onload=function(){
        var MAX=760,w=img.width,h=img.height;
        if(w>h&&w>MAX){h=Math.round(h*MAX/w);w=MAX;}
        else if(h>=w&&h>MAX){w=Math.round(w*MAX/h);h=MAX;}
        var cv=document.createElement('canvas');cv.width=w;cv.height=h;
        cv.getContext('2d').drawImage(img,0,0,w,h);
        try{res(cv.toDataURL('image/jpeg',0.72));}catch(e){rej(e);}
      };
      img.onerror=rej;img.src=fr.result;
    };
    fr.onerror=rej;fr.readAsDataURL(file);
  });
}

var PHOTOS=[],pending=null,phType=null,phOk=null;
var PHOTO_TYPES=ART.map(function(a){return {k:a.k,n:a.n};}).concat([{k:'other',n:{en:'Other drink',ar:'مشروب آخر'}}]);

$('addPhotoBtn').onclick=function(){sfx('tap');$('photoInput').click();};
$('photoInput').onchange=function(){
  var f=this.files&&this.files[0];this.value='';
  if(!f)return;
  compress(f).then(function(url){
    pending=url;phType=null;phOk=null;
    $('phPreview').src=url;
    document.querySelectorAll('#phType .chip').forEach(function(c){c.classList.remove('sel');});
    document.querySelectorAll('#phSheet [data-ok]').forEach(function(c){c.classList.remove('sel');});
    openSheet('phSheet');
  }).catch(function(){sfx('err');toast(t('nostorage'));});
};
function renderPhTypes(){
  var w=$('phType');w.innerHTML='';
  PHOTO_TYPES.forEach(function(p){
    var c=el('button','chip',esc(tx(p.n)));
    c.onclick=function(){w.querySelectorAll('.chip').forEach(function(x){x.classList.remove('sel');});c.classList.add('sel');phType=p.k;sfx('tap');};
    w.appendChild(c);
  });
}
document.querySelectorAll('#phSheet [data-ok]').forEach(function(b){
  b.onclick=function(){
    document.querySelectorAll('#phSheet [data-ok]').forEach(function(x){x.classList.remove('sel');});
    b.classList.add('sel');phOk=b.dataset.ok==='1';sfx('tap');
  };
});
$('phCancel').onclick=function(){pending=null;closeSheets();};
$('phSave').onclick=function(){
  if(!pending||!phType||phOk===null){sfx('err');toast(t('pickall'));return;}
  var rec={id:Date.now()+'-'+Math.random().toString(36).slice(2,7),ts:Date.now(),type:phType,ok:phOk,img:pending};
  dbPut(rec).then(function(){
    PHOTOS.unshift(rec);S.photoCount=PHOTOS.length;
    pending=null;closeSheets();
    addXP(15,t('xpphoto'),'perfect');save();renderGallery();renderToday();
  }).catch(function(){sfx('err');toast(t('nostorage'));});
};
function typeName(k){
  for(var i=0;i<PHOTO_TYPES.length;i++)if(PHOTO_TYPES[i].k===k)return tx(PHOTO_TYPES[i].n);
  return k;
}
function fdate(ts){
  var d=new Date(ts);
  return d.getDate()+'/'+(d.getMonth()+1)+'/'+String(d.getFullYear()).slice(2);
}
function renderGallery(){
  var g=$('photoGrid');g.innerHTML='';
  $('galEmpty').style.display=PHOTOS.length?'none':'';
  $('galHead').textContent=PHOTOS.length?(t('allphotos')+' · '+PHOTOS.length):'';
  PHOTOS.forEach(function(p){
    var c=el('div','gcell');
    c.innerHTML='<img src="'+p.img+'" alt=""><span class="tag">'+esc(typeName(p.type))+'</span>'+(p.ok?'<span class="ok">✓</span>':'');
    c.onclick=function(){openViewer(p);};
    g.appendChild(c);
  });
  // compare: first vs latest of the most-photographed type
  var box=$('compareBox');box.innerHTML='';
  var by={};PHOTOS.forEach(function(p){(by[p.type]=by[p.type]||[]).push(p);});
  var best=null;
  for(var k in by)if(by[k].length>=2&&(!best||by[k].length>by[best].length))best=k;
  if(best){
    var arr=by[best].slice().sort(function(a,b){return a.ts-b.ts;});
    var f=arr[0],l=arr[arr.length-1];
    box.innerHTML='<div class="cmp"><div class="eyebrow">'+esc(t('firstvslatest'))+' · '+esc(typeName(best))+'</div>'+
      '<div class="two"><figure><img src="'+f.img+'" alt=""><figcaption>'+t('first')+' · '+fdate(f.ts)+'</figcaption></figure>'+
      '<figure><img src="'+l.img+'" alt=""><figcaption>'+t('latest')+' · '+fdate(l.ts)+'</figcaption></figure></div></div>';
  }
}
var viewing=null;
function openViewer(p){
  viewing=p;$('vImg').src=p.img;
  $('vMeta').innerHTML='<b>'+esc(typeName(p.type))+'</b>'+fdate(p.ts)+' · '+(p.ok?t('landed'):t('practice'));
  $('viewer').classList.add('on');sfx('tap');
}
$('vClose').onclick=function(){$('viewer').classList.remove('on');viewing=null;};
$('vDel').onclick=function(){
  if(!viewing)return;
  var id=viewing.id;
  dbDel(id).then(function(){
    PHOTOS=PHOTOS.filter(function(x){return x.id!==id;});
    S.photoCount=PHOTOS.length;save();
    $('viewer').classList.remove('on');viewing=null;
    toast(t('deleted'));renderGallery();renderToday();
  });
};
function loadPhotos(){
  dbAll().then(function(list){
    PHOTOS=list.sort(function(a,b){return b.ts-a.ts;});
    S.photoCount=PHOTOS.length;save();renderGallery();renderToday();
  }).catch(function(){PHOTOS=[];renderGallery();});
}

/* ================= drinks menu ================= */
var gid=0;
function glassSVG(ls,tall){
  var h=tall?50:38,w=tall?26:32,x=(48-w)/2,y=(56-h)/2,id='gc'+(gid++),r=tall?4:5,s;
  s='<svg viewBox="0 0 48 56" width="40" height="46" aria-hidden="true">'+
    '<defs><clipPath id="'+id+'"><rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'"/></clipPath></defs>';
  var acc=0;
  ls.forEach(function(Lr){
    var lh=Lr.h*h;
    s+='<rect x="'+x+'" y="'+(y+h-acc-lh)+'" width="'+w+'" height="'+(lh+0.6)+'" fill="'+Lr.c+'" clip-path="url(#'+id+')"/>';
    acc+=lh;
  });
  return s+'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="none" stroke="#5A4A3E" stroke-width="1.5"/></svg>';
}
/* the same glass at build-animation size, drawn full, for the resting state */
function glassStatic(ls,tall){
  var W2=tall?64:80,H=tall?150:118,X=(170-W2)/2,Y=(170-H)/2,R=tall?10:12,id='gs'+(gid++),acc=0;
  var s='<defs><clipPath id="'+id+'"><rect x="'+X+'" y="'+Y+'" width="'+W2+'" height="'+H+'" rx="'+R+'"/></clipPath></defs>';
  ls.forEach(function(Lr){
    var lh=Lr.h*H;
    s+='<rect x="'+X+'" y="'+(Y+H-acc-lh).toFixed(1)+'" width="'+W2+'" height="'+(lh+0.6).toFixed(1)+'" fill="'+Lr.c+'" clip-path="url(#'+id+')"/>';
    acc+=lh;
  });
  return s+'<rect x="'+X+'" y="'+Y+'" width="'+W2+'" height="'+H+'" rx="'+R+'" fill="none" stroke="#5A4A3E" stroke-width="2.5"/>';
}
var curG='Moroccan';
function renderChips(){
  var w=$('chips');w.innerHTML='';
  GROUPS.forEach(function(G){
    var c=el('button','chip'+(G.k===curG?' sel':''),esc(tx(G.n)));
    c.onclick=function(){curG=G.k;sfx('tap');renderChips();renderDrinks();};
    w.appendChild(c);
  });
}
function renderDrinks(){
  var Lst=$('drinkList'),SE=$('seasonList');
  if(curG==='Season'){Lst.style.display='none';SE.style.display='';renderSeasons();return;}
  Lst.style.display='';SE.style.display='none';Lst.innerHTML='';
  DRINKS_DB.filter(function(d){return d.g.indexOf(curG)>-1;}).forEach(function(d){
    var tall=tx(d.cup).indexOf('Tall')>-1||tx(d.cup).indexOf('طويل')>-1;
    var v=S.vids[d.en];
    var e=el('div','acc');
    e.innerHTML='<button class="acchd"><span class="dkglass">'+glassSVG(d.lay,tall)+'</span>'+
      '<span class="t"><b>'+esc(L()==='ar'?d.ar:d.en)+'</b><span class="fr">'+esc(d.fr)+' · '+esc(d.tr)+'</span>'+
      '<span class="ar">'+esc(L()==='ar'?d.en:d.ar)+'</span></span><span class="chev">▾</span></button>'+
      '<div class="accbody"><span class="dkcup">'+esc(tx(d.cup))+'</span>'+
      '<div class="buildwrap"><svg class="buildsvg" viewBox="0 0 170 170"></svg>'+
        '<ol class="bsteps">'+d.build.map(function(b){return '<li>'+esc(tx(b))+'</li>';}).join('')+'</ol></div>'+
      '<button class="btn btn-ghost playbtn">▶ '+esc(t('build'))+'</button>'+
      '<div class="vidrow">'+
        (v&&v.url?'<a class="vbtn" href="'+esc(v.url)+'" target="_blank" rel="noopener">▶ '+esc(t('watch'))+'</a>':'')+
        (v&&v.clip?'<button class="vbtn playclip">▶ '+esc(t('watch'))+'</button>':'')+
        '<button class="vbtn ghost addvid">+ '+esc(t('video'))+'</button>'+
      '</div>'+
      '<div class="clipbox"></div>'+
      '<div class="dknote">'+esc(tx(d.note))+'</div></div>';

    var svg=e.querySelector('.buildsvg'),steps=e.querySelectorAll('.bsteps li'),cancel=null;
    svg.innerHTML=glassStatic(d.lay,tall);
    function runBuild(){
      if(cancel)cancel();
      sfx('tap');
      cancel=ANIM.buildAnim(svg,d.lay,tall,function(i){
        for(var j=0;j<steps.length;j++)steps[j].classList.toggle('on',j===Math.min(i,steps.length-1));
      },function(){sfx('done');});
    }
    e.querySelector('.playbtn').onclick=function(ev){ev.stopPropagation();runBuild();};
    e.querySelector('.addvid').onclick=function(ev){ev.stopPropagation();openVideoSheet(d.en);};
    var pc=e.querySelector('.playclip');
    if(pc)pc.onclick=function(ev){
      ev.stopPropagation();
      vGet(d.en).then(function(r){
        if(!r||!r.blob)return;
        var box=e.querySelector('.clipbox');
        box.innerHTML='<video controls playsinline style="width:100%;border-radius:12px;margin-bottom:10px"></video>';
        box.querySelector('video').src=URL.createObjectURL(r.blob);
      });
    };
    e.querySelector('.acchd').onclick=function(){
      var open=e.classList.contains('open');
      Lst.querySelectorAll('.acc').forEach(function(x){x.classList.remove('open');});
      if(!open){e.classList.add('open');sfx('tap');setTimeout(runBuild,180);}
      else if(cancel)cancel();
    };
    Lst.appendChild(e);
  });
}
function renderSeasons(){
  var w=$('seasonList');w.innerHTML='';
  SEASONS.forEach(function(s){
    var h='<h3>'+esc(tx(s.t))+'</h3><div class="mo">'+esc(tx(s.m))+'</div><p>'+esc(tx(s.p))+'</p><ul class="slist">';
    s.l.forEach(function(x){h+='<li><b>'+esc(tx(x[0]))+'</b><span>'+esc(tx(x[1]))+'</span></li>';});
    w.appendChild(el('div','season',h+'</ul>'));
  });
}

/* ================= sheets ================= */
function openSheet(id){$('scrim').classList.add('on');$(id).classList.add('on');}
function closeSheets(){
  $('scrim').classList.remove('on');
  document.querySelectorAll('.sheet').forEach(function(s){s.classList.remove('on');});
}
$('scrim').onclick=closeSheets;
$('closeSet').onclick=closeSheets;
$('setBtn').onclick=function(){initAudio();sfx('tap');syncToggles();openSheet('setSheet');};
function syncToggles(){
  document.querySelectorAll('#langTog button').forEach(function(b){b.classList.toggle('sel',b.dataset.l===S.lang);});
  document.querySelectorAll('#sndTog button').forEach(function(b){b.classList.toggle('sel',b.dataset.v===String(S.snd));});
}
document.querySelectorAll('#langTog button').forEach(function(b){
  b.onclick=function(){S.lang=b.dataset.l;save();applyLang();syncToggles();sfx('tap');};
});
document.querySelectorAll('#sndTog button').forEach(function(b){
  b.onclick=function(){S.snd=parseInt(b.dataset.v,10);save();syncToggles();if(S.snd){initAudio();sfx('xp');}};
});
$('resetBtn').onclick=function(){
  var self=this;
  if(self.dataset.c){
    S.xp=0;S.day=1;S.doneDays=[];S.lastDone=null;S.streak=0;S.shots=[];S.perfect=0;S.pours=0;
    S.art={blob:0,monk:0,heart:0,rose:0,tulip:0};S.badgesSeen=0;
    save();renderAll();$('verdictBox').innerHTML='';
    self.textContent=t('reset');delete self.dataset.c;
    toast(t('resetdone'));closeSheets();
  }else{
    self.dataset.c='1';self.textContent=t('resetconfirm');
    setTimeout(function(){if(self.dataset.c){self.textContent=t('reset');delete self.dataset.c;}},4000);
  }
};

/* ================= nav & segments ================= */
document.querySelectorAll('nav button').forEach(function(b){
  b.onclick=function(){
    document.querySelectorAll('nav button').forEach(function(x){x.classList.remove('on');});
    document.querySelectorAll('.panel').forEach(function(x){x.classList.remove('on');});
    b.classList.add('on');$('p-'+b.dataset.p).classList.add('on');
    window.scrollTo(0,0);sfx('tap');
    if(b.dataset.p!=='brew')stopSteam();
  };
});
function segify(segId,map){
  document.querySelectorAll('#'+segId+' button').forEach(function(b){
    b.onclick=function(){
      document.querySelectorAll('#'+segId+' button').forEach(function(x){x.classList.remove('sel');});
      b.classList.add('sel');sfx('tap');
      for(var k in map)$(map[k]).style.display=(k===b.dataset.s?'':'none');
      if(segId==='brewSeg'&&b.dataset.s!=='milk')stopSteam();
      if(segId==='artSeg'&&b.dataset.s==='gallery')renderGallery();
    };
  });
}
segify('learnSeg',{modules:'moduleList',card:'cardView'});
segify('brewSeg',{shot:'shotView',milk:'milkView'});
segify('artSeg',{ladder:'ladderView',trainer:'trainerView',gallery:'galleryView'});
/* the Menu tab is drinks only */

/* ================= language ================= */
function applyLang(){
  var ar=S.lang==='ar';
  document.documentElement.lang=ar?'ar':'en';
  document.documentElement.dir=ar?'rtl':'ltr';
  document.querySelectorAll('[data-ui]').forEach(function(e){e.textContent=t(e.dataset.ui);});
  var v=$('verLine');if(v)v.textContent=t('version')+' '+(typeof APP_VERSION==='string'?APP_VERSION:'');
  renderAll();
}
function renderAll(){
  renderLv();renderToday();renderModules();renderCard();renderShot();renderLog();
  renderCues();renderLadder();renderChips();renderDrinks();renderPhTypes();renderGallery();
  renderPatChips();renderReminder();
  if(player){player.stop();player.pattern(curPat);setPlayLabel(false);}
  stopSteam();
}

/* ================= pour trainer ================= */
var player=null,curPat='heart';
function renderPatChips(){
  var w=$('patChips');w.innerHTML='';
  ART.forEach(function(a){
    var c=el('button','chip'+(a.k===curPat?' sel':''),esc(tx(a.n)));
    c.onclick=function(){curPat=a.k;sfx('tap');renderPatChips();if(player){player.pattern(a.k);setPlayLabel(false);}};
    w.appendChild(c);
  });
}
function setPlayLabel(playing){$('pPlay').textContent=playing?t('pause'):(player&&player.p>=1?t('replay'):t('play'));}
function initTrainer(){
  if(player)return;
  player=new ANIM.Player($('pourSvg'),function(p,ph){
    $('pTrack').style.width=(p*100)+'%';
    $('pPhase').textContent=t(ph.k);
    $('pHint').textContent=(ph.k==='phDrop')?t('trainernote'):'';
  });
  player.pattern(curPat);
  setPlayLabel(false);
}
$('pPlay').onclick=function(){
  initTrainer();
  if(player.playing){player.stop();setPlayLabel(false);return;}
  sfx('tap');
  player.play(function(){setPlayLabel(false);sfx('done');});
  setPlayLabel(true);
};
$('pStep').onclick=function(){initTrainer();player.step();setPlayLabel(false);sfx('tap');};
document.querySelectorAll('#spdTog button').forEach(function(b){
  b.onclick=function(){
    document.querySelectorAll('#spdTog button').forEach(function(x){x.classList.remove('sel');});
    b.classList.add('sel');initTrainer();player.speed=parseFloat(b.dataset.v);sfx('tap');
  };
});

/* ================= video ================= */
var vidTargetName=null,VDB=null;
function openVDB(){
  return new Promise(function(res,rej){
    if(VDB)return res(VDB);
    try{
      var rq=indexedDB.open('bq_videos',1);
      rq.onupgradeneeded=function(e){var db=e.target.result;if(!db.objectStoreNames.contains('v'))db.createObjectStore('v',{keyPath:'id'});};
      rq.onsuccess=function(e){VDB=e.target.result;res(VDB);};
      rq.onerror=function(){rej(rq.error);};
    }catch(e){rej(e);}
  });
}
function vPut(r){return openVDB().then(function(db){return new Promise(function(res,rej){
  var tr=db.transaction('v','readwrite');tr.objectStore('v').put(r);
  tr.oncomplete=res;tr.onerror=function(){rej(tr.error);};});});}
function vGet(id){return openVDB().then(function(db){return new Promise(function(res){
  var rq=db.transaction('v','readonly').objectStore('v').get(id);
  rq.onsuccess=function(){res(rq.result||null);};rq.onerror=function(){res(null);};});});}
function vDel(id){return openVDB().then(function(db){return new Promise(function(res){
  var tr=db.transaction('v','readwrite');tr.objectStore('v').delete(id);
  tr.oncomplete=res;tr.onerror=res;});});}

function openVideoSheet(name){
  vidTargetName=name;
  $('vidTarget').textContent=name;
  $('vidLink').value=(S.vids[name]&&S.vids[name].url)||'';
  $('vidDel').style.display=(S.vids[name])?'':'none';
  openSheet('vidSheet');
}
$('vidClose').onclick=closeSheets;
$('vidClipBtn').onclick=function(){$('vidInput').click();};
$('vidInput').onchange=function(){
  var f=this.files&&this.files[0];this.value='';
  if(!f||!vidTargetName)return;
  if(f.size>8*1024*1024){sfx('err');toast(t('cliptoobig'));return;}
  var name=vidTargetName;
  vPut({id:name,blob:f}).then(function(){
    S.vids[name]={clip:true};save();closeSheets();
    sfx('done');toast(t('clipsaved'));renderDrinks();
  }).catch(function(){sfx('err');toast(t('nostorage'));});
};
$('vidLinkSave').onclick=function(){
  var u=$('vidLink').value.trim();
  if(!u||!vidTargetName)return;
  if(!/^https?:\/\//i.test(u)){sfx('err');toast('https://…');return;}
  S.vids[vidTargetName]={url:u};save();closeSheets();
  sfx('done');toast(t('linksaved'));renderDrinks();
};
$('vidDel').onclick=function(){
  if(!vidTargetName)return;
  var name=vidTargetName;
  vDel(name).then(function(){
    delete S.vids[name];save();closeSheets();renderDrinks();
  });
};

/* ================= backup ================= */
function canDownload(){
  try{return typeof URL!=='undefined'&&typeof URL.createObjectURL==='function';}catch(e){return false;}
}
$('expBtn').onclick=function(){
  dbAll().then(function(list){
    var payload={app:'barista-quest',v:1,at:Date.now(),state:S,photos:list};
    var json=JSON.stringify(payload);
    try{
      var url,revoke=null;
      if(inApk()){
        /* A WebView cannot read a blob: URL from its download hook, so hand it a data: URL
           the Android side can decode and write to the Downloads folder. */
        url='data:application/json;base64,'+btoa(unescape(encodeURIComponent(json)));
      }else{
        var blob=new Blob([json],{type:'application/json'});
        url=URL.createObjectURL(blob);revoke=url;
      }
      var a=document.createElement('a');
      a.href=url;a.download='barista-quest-backup.json';
      document.body.appendChild(a);a.click();
      setTimeout(function(){if(revoke)URL.revokeObjectURL(revoke);if(a.parentNode)a.parentNode.removeChild(a);},1500);
      sfx('done');toast(t('exportok'));
    }catch(e){sfx('err');toast(t('exportblocked'));}
  }).catch(function(){sfx('err');toast(t('exportblocked'));});
};
$('impBtn').onclick=function(){$('impInput').click();};
$('impInput').onchange=function(){
  var f=this.files&&this.files[0];this.value='';
  if(!f)return;
  var fr=new FileReader();
  fr.onload=function(){
    var p;
    try{p=JSON.parse(fr.result);}catch(e){sfx('err');toast(t('importbad'));return;}
    if(!p||p.app!=='barista-quest'){sfx('err');toast(t('importbad'));return;}
    if(p.state)for(var k in p.state)if(p.state.hasOwnProperty(k))S[k]=p.state[k];
    save();
    var jobs=(p.photos||[]).map(function(r){return dbPut(r);});
    Promise.all(jobs).then(function(){
      sfx('done');toast(t('importok'));closeSheets();loadPhotos();applyLang();
    }).catch(function(){applyLang();});
  };
  fr.onerror=function(){sfx('err');toast(t('importbad'));};
  fr.readAsText(f);
};

/* ================= daily reminder (APK only) ================= */
/* The native side is only there inside the APK; in a browser these controls stay hidden,
   because a web page cannot wake a phone at a set time without a push server. */
function native(){try{return (typeof BQNative!=='undefined')?BQNative:null;}catch(e){return null;}}

function remText(){
  var d=Math.min(S.day,28),m=DAYS[d-1];
  return {title:(L()==='ar'?('اليوم '+d+' — '):('Day '+d+' — '))+tx(m.t), body:tx(m.b[0])};
}
function pushReminder(){
  var n=native();if(!n)return;
  try{
    var x=remText();
    n.setReminder(!!S.rem.on,S.rem.h|0,S.rem.m|0,x.title,x.body);
  }catch(e){}
}
function clock(h,m){return (h<10?'0':'')+h+':'+(m<10?'0':'')+m;}
function renderReminder(){
  var n=native();
  if(!n){$('remRow').style.display='none';$('remTimeRow').style.display='none';return;}
  $('remRow').style.display='';
  $('remTimeRow').style.display=S.rem.on?'':'none';
  $('remClock').textContent=clock(S.rem.h|0,S.rem.m|0);
  document.querySelectorAll('#remTog button').forEach(function(b){
    b.classList.toggle('sel',b.dataset.v===String(S.rem.on?1:0));
  });
  var hint='';
  try{if(S.rem.on&&n.exactAllowed&&!n.exactAllowed())hint=t('remapprox');}catch(e){}
  $('remHint').textContent=hint;
}
document.querySelectorAll('#remTog button').forEach(function(b){
  b.onclick=function(){
    S.rem.on=b.dataset.v==='1'?1:0;save();sfx('tap');
    renderReminder();pushReminder();
    toast(S.rem.on?t('reminderset')+' · '+clock(S.rem.h|0,S.rem.m|0):t('reminderoff'));
  };
});
function bumpRem(step){
  var total=((S.rem.h|0)*60+(S.rem.m|0)+step+1440)%1440;
  S.rem.h=Math.floor(total/60);S.rem.m=total%60;
  save();sfx('tap');renderReminder();pushReminder();
}
$('remDn').onclick=function(){bumpRem(-15);};
$('remUp').onclick=function(){bumpRem(15);};

/* ================= install / offline / updates ================= */
var APP_VERSION='1.4.0';
var deferredPrompt=null;

window.addEventListener('beforeinstallprompt',function(e){
  e.preventDefault();deferredPrompt=e;
  $('installRow').style.display='';
});
window.addEventListener('appinstalled',function(){
  deferredPrompt=null;
  $('installRow').style.display='none';
  toast(t('installed'));
});
$('installBtn').onclick=function(){
  if(!deferredPrompt)return;
  deferredPrompt.prompt();
  deferredPrompt.userChoice.then(function(){deferredPrompt=null;$('installRow').style.display='none';});
};

window.addEventListener('offline',function(){toast(t('offline'));});

/* true when the page is the copy bundled inside the Android APK */
function inApk(){return location.hostname==='appassets.androidplatform.net';}

/* No service worker inside the APK: every file is already on the phone, and sw.js
   is not bundled, so registering it would only fail. */
if('serviceWorker' in navigator && location.protocol!=='file:' && !inApk()){
  window.addEventListener('load',function(){
    navigator.serviceWorker.register('sw.js').then(function(reg){
      reg.addEventListener('updatefound',function(){
        var nw=reg.installing;
        if(!nw)return;
        nw.addEventListener('statechange',function(){
          if(nw.state==='installed'&&navigator.serviceWorker.controller)toast(t('updated'));
        });
      });
    }).catch(function(){ /* served without a service worker — the app still works */ });
  });
}

/* ================= boot ================= */
document.addEventListener('click',function once(){initAudio();document.removeEventListener('click',once);},{once:true});
normalizeStreak();
applyLang();
loadPhotos();
/* keep the notification text in step with today's mission */
pushReminder();
})();
