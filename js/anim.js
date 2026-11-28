/* Animations: the latte-art pour trainer, drink build animations, and confetti.
   Everything is drawn in code — no video files, works offline. */
var ANIM=(function(){
'use strict';

function lerp(a,b,p){return a+(b-a)*p;}
function clamp(v,a,b){return v<a?a:v>b?b:v;}
/* progress inside a phase that runs from s to e */
function seg(p,s,e){return clamp((p-s)/(e-s),0,1);}
function ease(t){return t<0.5?2*t*t:1-Math.pow(-2*t+2,2)/2;}

/* ---------- phase map, shared by every pattern ----------
   0.00 tilt | 0.12 fill high | 0.46 THE DROP | 0.54 draw | 0.86 cut | 1.0 done */
var PH=[
 {s:0,    e:0.12, k:'phTilt'},
 {s:0.12, e:0.46, k:'phFill'},
 {s:0.46, e:0.54, k:'phDrop'},
 {s:0.54, e:0.86, k:'phDraw'},
 {s:0.86, e:1.00, k:'phCut'}
];
function phaseAt(p){
  for(var i=0;i<PH.length;i++)if(p>=PH[i].s&&p<PH[i].e)return PH[i];
  return {s:1,e:1,k:'phDone'};
}

/* ---------- the drawing of each pattern in the top view ----------
   Each returns SVG markup for white milk on the crema, given draw progress d (0..1)
   and cut progress c (0..1). Centre 0,0 in a 100-wide local space. */
var W='#F7EFE3';
function pBlob(d){
  var r=lerp(0,17,ease(d));
  return r<0.5?'':'<circle cx="0" cy="8" r="'+r.toFixed(1)+'" fill="'+W+'"/>';
}
function pMonk(d,c){
  var r=lerp(0,30,ease(d)),s='';
  if(r>0.5)s+='<circle cx="0" cy="2" r="'+r.toFixed(1)+'" fill="'+W+'"/>';
  if(c>0)s+='<rect x="-1.6" y="'+(-34)+'" width="3.2" height="'+(68*c).toFixed(1)+'" fill="#6B4A2E"/>';
  return s;
}
function pHeart(d,c){
  var r=lerp(0,29,ease(d)),s='';
  if(c<=0)return r<0.5?'':'<circle cx="0" cy="2" r="'+r.toFixed(1)+'" fill="'+W+'"/>';
  /* as the cut is drawn the circle is pulled into a heart */
  var m=ease(c);
  var circle='<circle cx="0" cy="2" r="'+r.toFixed(1)+'" fill="'+W+'" opacity="'+(1-m).toFixed(2)+'"/>';
  var heart='<path opacity="'+m.toFixed(2)+'" fill="'+W+'" transform="translate(0,2) scale('+(r/26).toFixed(3)+')" '+
            'd="M0 26C-16 14 -25 5 -25 -6A13 13 0 0 1 0 -13A13 13 0 0 1 25 -6C25 5 16 14 0 26Z"/>';
  var cut='<rect x="-1.6" y="-34" width="3.2" height="'+(68*m).toFixed(1)+'" fill="#6B4A2E" opacity="'+(1-m*0.85).toFixed(2)+'"/>';
  return circle+heart+cut;
}
function pRose(d,c){
  var s='',n=6,i,shown=d*n;
  for(i=0;i<n;i++){
    var a=clamp(shown-i,0,1);if(a<=0)continue;
    var y=-26+i*10, w=lerp(4,22,ease(a));
    s+='<ellipse cx="0" cy="'+y+'" rx="'+w.toFixed(1)+'" ry="'+(6+i*0.6).toFixed(1)+'" fill="'+W+'" opacity="'+a.toFixed(2)+'"/>';
  }
  if(c>0)s+='<rect x="-1.5" y="-34" width="3" height="'+(70*c).toFixed(1)+'" fill="'+W+'"/>';
  return s;
}
function pTulip(d,c){
  var s='',n=3,i,shown=d*n;
  var ys=[-16,0,14],rs=[20,15,10];
  for(i=0;i<n;i++){
    var a=clamp(shown-i,0,1);if(a<=0)continue;
    var r=lerp(0,rs[i],ease(a));
    s+='<ellipse cx="0" cy="'+ys[i]+'" rx="'+r.toFixed(1)+'" ry="'+(r*0.72).toFixed(1)+'" fill="'+W+'"/>';
  }
  if(c>0)s+='<rect x="-1.6" y="-30" width="3.2" height="'+(58*c).toFixed(1)+'" fill="#6B4A2E"/>';
  return s;
}
var PATTERNS={blob:pBlob,monk:pMonk,heart:pHeart,rose:pRose,tulip:pTulip};

/* ---------- the whole scene for one frame ---------- */
function scene(pat,p,labelFill){
  var fn=PATTERNS[pat]||pBlob;
  var tilt=lerp(0,-16,ease(seg(p,0,0.12)));           /* cup tilts, then levels again */
  if(p>0.54)tilt=lerp(-16,0,ease(seg(p,0.54,0.86)));
  var fill=lerp(0.18,0.78,ease(seg(p,0.12,0.5)));      /* how full the cup is */
  /* jug: high and far while filling, then drops fast and close */
  var jx,jy,rot,streamW;
  if(p<0.12){jx=96;jy=10;rot=-6;streamW=0;}
  else if(p<0.46){var a=ease(seg(p,0.12,0.46));jx=lerp(96,92,a);jy=lerp(14,20,a);rot=lerp(-14,-26,a);streamW=3;}
  else if(p<0.54){var b=ease(seg(p,0.46,0.54));jx=lerp(92,78,b);jy=lerp(20,86,b);rot=lerp(-26,-40,b);streamW=lerp(3,10,b);}
  else if(p<0.86){
    var c2=seg(p,0.54,0.86);
    jy=lerp(86,88,c2);rot=-42;streamW=10;
    jx=78;
    if(pat==='rose')jx=78+Math.sin(c2*Math.PI*9)*16-c2*8;      /* wiggle and travel back */
    else if(pat==='tulip')jx=78+Math.sin(c2*Math.PI*3)*7;      /* push, stop, push */
  }
  else{var d2=ease(seg(p,0.86,1));jx=lerp(78,74,d2);jy=lerp(88,38,d2);rot=lerp(-42,-18,d2);streamW=lerp(10,1.5,d2);}

  var draw=seg(p,0.54,0.86), cut=seg(p,0.86,1);
  var art=fn(draw,cut);

  /* ---- side view (left) ---- */
  var side=''+
   '<g transform="translate(78,150) rotate('+tilt.toFixed(1)+')">'+
     '<path d="M-42 -46 L42 -46 L34 34 Q0 44 -34 34 Z" fill="#241C17" stroke="#5A4A3E" stroke-width="2.5"/>'+
     '<clipPath id="cupClip"><path d="M-40 -44 L40 -44 L32 32 Q0 42 -32 32 Z"/></clipPath>'+
     '<g clip-path="url(#cupClip)">'+
       '<rect x="-42" y="'+(34-86*fill).toFixed(1)+'" width="84" height="86" fill="#6B4A2E"/>'+
       '<rect x="-42" y="'+(34-86*fill).toFixed(1)+'" width="84" height="7" fill="#9A6C3E"/>'+
     '</g>'+
     '<path d="M42 -34 q22 2 22 22 t-22 20" fill="none" stroke="#5A4A3E" stroke-width="7"/>'+
   '</g>'+
   '<ellipse cx="78" cy="196" rx="56" ry="9" fill="#2B231E"/>';

  var stream = streamW>0.4
   ? '<rect x="'+(jx-2).toFixed(1)+'" y="'+(jy+26).toFixed(1)+'" width="'+streamW.toFixed(1)+'" height="'+Math.max(0,118-jy).toFixed(1)+'" rx="'+(streamW/2).toFixed(1)+'" fill="#F3E7D8" opacity=".92"/>'
   : '';

  var jug='<g transform="translate('+jx.toFixed(1)+','+jy.toFixed(1)+') rotate('+rot.toFixed(1)+')">'+
    '<path d="M-26 -22 L26 -22 L20 20 L-20 20 Z" fill="#8C8178" stroke="#B9AFA4" stroke-width="2"/>'+
    '<path d="M-26 -22 L-2 -34 L10 -22 Z" fill="#B9AFA4"/>'+
    '<path d="M26 -14 q16 6 10 22" fill="none" stroke="#B9AFA4" stroke-width="5"/>'+
    '<rect x="-20" y="-16" width="40" height="12" fill="#F3E7D8" opacity=".75"/>'+
  '</g>';

  /* ---- top view (right) ---- */
  var top=''+
   '<g transform="translate(258,128)">'+
     '<circle r="62" fill="#241C17" stroke="#5A4A3E" stroke-width="3"/>'+
     '<circle r="55" fill="#6B4A2E"/>'+
     '<circle r="55" fill="#8A6038" opacity=".5"/>'+
     '<g transform="scale(1.02)">'+art+'</g>'+
   '</g>'+
   '<text x="258" y="212" text-anchor="middle" fill="'+(labelFill||'#A3907E')+'" font-size="11" font-family="Outfit,sans-serif">top view</text>';

  return side+stream+jug+top;
}

/* ---------- player ---------- */
function Player(svg,onFrame){
  this.svg=svg;this.onFrame=onFrame;this.p=0;this.speed=1;this.raf=null;this.playing=false;this.pat='heart';
}
Player.prototype.render=function(){
  this.svg.innerHTML=scene(this.pat,this.p);
  if(this.onFrame)this.onFrame(this.p,phaseAt(this.p));
};
Player.prototype.set=function(p){this.p=clamp(p,0,1);this.render();};
Player.prototype.pattern=function(k){this.pat=k;this.set(0);};
Player.prototype.stop=function(){
  this.playing=false;
  if(this.raf)cancelAnimationFrame(this.raf);
  this.raf=null;
};
Player.prototype.play=function(onEnd){
  var self=this;
  this.stop();
  if(this.p>=1)this.p=0;
  this.playing=true;
  var last=performance.now(),DUR=7000;
  function tick(now){
    if(!self.playing)return;
    var dt=now-last;last=now;
    self.p=clamp(self.p+(dt/DUR)*self.speed,0,1);
    self.render();
    if(self.p>=1){self.playing=false;self.raf=null;if(onEnd)onEnd();return;}
    self.raf=requestAnimationFrame(tick);
  }
  this.raf=requestAnimationFrame(tick);
};
/* jump to the start of the next phase */
Player.prototype.step=function(){
  this.stop();
  for(var i=0;i<PH.length;i++)if(this.p<PH[i].s-0.001){this.set(PH[i].s);return;}
  this.set(this.p>=1?0:1);
};

/* ---------- drink build animation ---------- */
/* Fills a glass layer by layer. Calls onStep(i) as each layer starts. */
function buildAnim(svg,layers,tall,onStep,onEnd){
  var W2=tall?64:80,H=tall?150:118,X=(170-W2)/2,Y=(170-H)/2,R=tall?10:12;
  var n=layers.length,per=900,t0=null,raf=null;
  function frame(now){
    if(t0===null)t0=now;
    var el=now-t0,done=el/(per*n),idx=Math.min(n-1,Math.floor(done*n));
    var body='',acc=0;
    for(var i=0;i<n;i++){
      var local=clamp(done*n-i,0,1),lh=layers[i].h*H*ease(local);
      if(lh>0.3)body+='<rect x="'+X+'" y="'+(Y+H-acc-lh).toFixed(1)+'" width="'+W2+'" height="'+(lh+0.6).toFixed(1)+'" fill="'+layers[i].c+'" clip-path="url(#bclip)"/>';
      acc+=layers[i].h*H*local;
    }
    svg.innerHTML='<defs><clipPath id="bclip"><rect x="'+X+'" y="'+Y+'" width="'+W2+'" height="'+H+'" rx="'+R+'"/></clipPath></defs>'+
      body+'<rect x="'+X+'" y="'+Y+'" width="'+W2+'" height="'+H+'" rx="'+R+'" fill="none" stroke="#5A4A3E" stroke-width="2.5"/>';
    if(onStep)onStep(idx);
    if(el<per*n){raf=requestAnimationFrame(frame);}
    else if(onEnd)onEnd();
  }
  raf=requestAnimationFrame(frame);
  return function(){if(raf)cancelAnimationFrame(raf);};
}

/* ---------- confetti ---------- */
var cvs=null,ctx=null,bits=[],craf=null;
function confetti(n){
  if(!cvs){cvs=document.getElementById('confetti');if(!cvs)return;ctx=cvs.getContext('2d');}
  cvs.width=window.innerWidth;cvs.height=window.innerHeight;
  cvs.style.display='block';
  var cols=['#E0A458','#F5EADC','#7FB069','#E0C341','#D9705B'];
  for(var i=0;i<(n||70);i++){
    bits.push({x:Math.random()*cvs.width,y:-20-Math.random()*cvs.height*0.4,
      vx:(Math.random()-0.5)*2.4,vy:2+Math.random()*3.4,
      w:5+Math.random()*7,h:7+Math.random()*9,
      a:Math.random()*Math.PI,va:(Math.random()-0.5)*0.26,
      c:cols[(Math.random()*cols.length)|0]});
  }
  if(craf)return;
  (function loop(){
    ctx.clearRect(0,0,cvs.width,cvs.height);
    for(var i=bits.length-1;i>=0;i--){
      var b=bits[i];
      b.x+=b.vx;b.y+=b.vy;b.vy+=0.045;b.a+=b.va;
      if(b.y>cvs.height+30){bits.splice(i,1);continue;}
      ctx.save();ctx.translate(b.x,b.y);ctx.rotate(b.a);
      ctx.fillStyle=b.c;ctx.fillRect(-b.w/2,-b.h/2,b.w,b.h);ctx.restore();
    }
    if(bits.length){craf=requestAnimationFrame(loop);}
    else{craf=null;ctx.clearRect(0,0,cvs.width,cvs.height);cvs.style.display='none';}
  })();
}

return {Player:Player,buildAnim:buildAnim,confetti:confetti,phaseAt:phaseAt,PH:PH};
})();
