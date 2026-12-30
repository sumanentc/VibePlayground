import {Valley,DEFAULT_WORLD} from './world.js';

const clone=o=>JSON.parse(JSON.stringify(o));
const key='elsewhere-worlds-v1';
const config=clone(DEFAULT_WORLD);let valley;let entered=false;let toastTimer;let audio;
const $=s=>document.querySelector(s);

class Soundscape{
  async start(){
    if(this.ctx){await this.ctx.resume();this.set(true);return}
    const Ctx=window.AudioContext||window.webkitAudioContext;if(!Ctx)return;
    this.ctx=new Ctx();this.master=this.ctx.createGain();this.master.gain.value=.0001;this.master.connect(this.ctx.destination);this.ambience=this.ctx.createGain();this.ambience.gain.value=.3;this.ambience.connect(this.master);
    const n=this.ctx.sampleRate*3;const buffer=this.ctx.createBuffer(1,n,this.ctx.sampleRate);const data=buffer.getChannelData(0);let last=0;for(let i=0;i<n;i++){const white=Math.random()*2-1;last=(last+.025*white)/1.025;data[i]=last*3.5}
    const source=this.ctx.createBufferSource();source.buffer=buffer;source.loop=true;const low=this.ctx.createBiquadFilter();low.type='lowpass';low.frequency.value=config.weather==='rain'?1150:420;const base=this.ctx.createGain();base.gain.value=.5;source.connect(low);low.connect(base);base.connect(this.ambience);source.start();this.noise=low;this.rainBed=base;
    const streamOsc=this.ctx.createOscillator();streamOsc.type='sine';streamOsc.frequency.value=67;const streamGain=this.ctx.createGain();streamGain.gain.value=.026;streamOsc.connect(streamGain);streamGain.connect(this.ambience);streamOsc.start();
    this.birdTimer=setInterval(()=>this.chirp(),1800+Math.random()*1700);this.set(true);
  }
  chirp(){if(!this.ctx||this.ctx.state!=='running'||!this.enabled)return;const now=this.ctx.currentTime;const osc=this.ctx.createOscillator(),gain=this.ctx.createGain();osc.type='sine';const base=1700+Math.random()*850;osc.frequency.setValueAtTime(base,now);osc.frequency.exponentialRampToValueAtTime(base*1.22,now+.075);osc.frequency.exponentialRampToValueAtTime(base*.78,now+.19);gain.gain.setValueAtTime(.0001,now);gain.gain.exponentialRampToValueAtTime(.035,now+.02);gain.gain.exponentialRampToValueAtTime(.0001,now+.21);osc.connect(gain);gain.connect(this.ambience);osc.start(now);osc.stop(now+.23)}
  set(on){this.enabled=on;config.sound=on;if(!this.ctx)return;this.ctx.resume();this.master.gain.cancelScheduledValues(this.ctx.currentTime);this.master.gain.setTargetAtTime(on ? 0.8 : 0.0001,this.ctx.currentTime,.25);$('#sound-toggle').setAttribute('aria-label',on?'Turn ambient sound off':'Turn ambient sound on');$('#sound-toggle .sound-state').textContent=on?'Sound on':'Sound off';$('#sound-toggle').classList.toggle('sound-on',on)}
  setWeather(w){if(this.noise)this.noise.frequency.setTargetAtTime(w==='rain'?1900:w==='fog'?330:550,this.ctx.currentTime,.6)}
}

function getSaved(){try{return JSON.parse(localStorage.getItem(key)||'[]')}catch{return[]}}
function persist(list){localStorage.setItem(key,JSON.stringify(list))}
function showToast(message){const el=$('#toast');el.textContent=message;el.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),2300)}
function weatherText(){const w={clear:'Clear skies',rain:'Rainfall',fog:'Soft fog'}[config.weather],t={morning:'Morning',sunset:'Sunset',night:'Night'}[config.timeOfDay];return `${w} · ${t}`}
function updateWeatherLabel(){const values={clear:'A clear morning',rain:'Rain in the valley',fog:'A soft valley fog'};$('#weather-label').textContent=values[config.weather];$('#hud-weather').textContent=weatherText()}
function updateRange(input){const min=Number(input.min),max=Number(input.max),percent=(Number(input.value)-min)/(max-min)*100;input.style.background=`linear-gradient(90deg,#738b70 0 ${percent}%,#d9dfd6 ${percent}% 100%)`}
function refreshSaved(){const box=$('#saved-worlds');box.innerHTML='';getSaved().forEach((item,index)=>{const row=document.createElement('div');row.className='saved-item';const title=document.createElement('span');title.textContent=item.name+' · '+item.weather+' / '+item.timeOfDay;const actions=document.createElement('span');const load=document.createElement('button');load.textContent='Restore';load.addEventListener('click',()=>loadWorld(index));const remove=document.createElement('button');remove.textContent='×';remove.title='Delete saved world';remove.addEventListener('click',()=>{const list=getSaved();list.splice(index,1);persist(list);refreshSaved()});actions.append(load,remove);row.append(title,actions);box.append(row)})}
function reflectControls(){document.querySelectorAll('[data-time]').forEach(b=>b.classList.toggle('active',b.dataset.time===config.timeOfDay));document.querySelectorAll('[data-weather]').forEach(b=>b.classList.toggle('active',b.dataset.weather===config.weather));$('#greenery').value=config.vegetation.density;$('#wind').value=config.wind;$('#greenery-value').textContent=config.vegetation.density<.4?'Open and airy':config.vegetation.density<.73?'A little more':'Deep woods';$('#wind-value').textContent=config.wind<.2?'Still':config.wind<.57?'Gentle':'Wandering';updateRange($('#greenery'));updateRange($('#wind'));updateWeatherLabel()}
function loadWorld(index){const item=getSaved()[index];if(!item)return;Object.assign(config,clone(item));valley.applyConfig(config);reflectControls();showToast(`Welcome back to ${item.name}.`)}

async function init(){
  valley=new Valley($('#world'),config);audio=new Soundscape();
  // Let the renderer paint the landscape before revealing the welcome copy.
  requestAnimationFrame(()=>setTimeout(()=>$('#loading').classList.add('hide'),380));
  reflectControls();refreshSaved();
  $('#enter-world').addEventListener('click',()=>{entered=true;$('#intro').style.opacity='0';$('#intro').style.transform='translateY(calc(-46% + 12px))';$('#intro').style.pointerEvents='none';$('#world-hud').style.opacity='1';$('#world-hud').style.pointerEvents='auto';$('#world-hud').setAttribute('aria-hidden','false');$('#mobile-controls').classList.toggle('show',innerWidth<700);$('#mobile-controls').setAttribute('aria-hidden','false');setTimeout(()=>{if(innerWidth>700)$('#world').requestPointerLock?.()},350)});
  $('#leave-world').addEventListener('click',leave);$('#studio-open').addEventListener('click',()=>toggleStudio(true));$('#studio-close').addEventListener('click',()=>toggleStudio(false));
  document.addEventListener('pointerlockchange',()=>{if(document.pointerLockElement!==$('#world')&&entered&&innerWidth>700){$('#world-hud .crosshair').style.opacity='.28'}});
  document.addEventListener('mousemove',e=>{if(document.pointerLockElement===$('#world'))valley.look(e.movementX,e.movementY)});
  addEventListener('keydown',e=>{valley.keys[e.code]=true;if(['Space','ArrowUp','ArrowDown'].includes(e.code))e.preventDefault();if(e.code==='Escape'&&$('#studio').classList.contains('open'))toggleStudio(false)});addEventListener('keyup',e=>{valley.keys[e.code]=false});
  $('#world').addEventListener('click',()=>{if(entered&&!$('#studio').classList.contains('open')&&innerWidth>700&&document.pointerLockElement!==$('#world'))$('#world').requestPointerLock?.()});
  $('#time-choices').addEventListener('click',e=>{const b=e.target.closest('[data-time]');if(!b)return;config.timeOfDay=b.dataset.time;valley.setTime(config.timeOfDay);reflectControls()});
  $('#weather-choices').addEventListener('click',e=>{const b=e.target.closest('[data-weather]');if(!b)return;config.weather=b.dataset.weather;valley.setWeather(config.weather);audio.setWeather(config.weather);reflectControls()});
  $('#greenery').addEventListener('input',e=>{config.vegetation.density=Number(e.target.value);valley.setDensity(config.vegetation.density);reflectControls()});$('#wind').addEventListener('input',e=>{config.wind=Number(e.target.value);valley.setWind(config.wind);reflectControls()});
  $('#sound-toggle').addEventListener('click',async()=>{if(!audio.ctx||!audio.enabled)await audio.start();else audio.set(false)});
  $('#save-world').addEventListener('click',()=>{const list=getSaved();const item={...clone(config),id:`valley-${Date.now()}`,name:'Living Valley'};list.unshift(item);persist(list.slice(0,8));refreshSaved();showToast('This moment is saved.');});
  setupMobileLook();
}
function toggleStudio(open){$('#studio').classList.toggle('open',open);$('#studio').setAttribute('aria-hidden',String(!open));if(open&&document.pointerLockElement)document.exitPointerLock()}
function leave(){entered=false;if(document.pointerLockElement)document.exitPointerLock();$('#intro').style.opacity='1';$('#intro').style.transform='translateY(-46%)';$('#intro').style.pointerEvents='auto';$('#world-hud').style.opacity='0';$('#world-hud').style.pointerEvents='none';$('#world-hud').setAttribute('aria-hidden','true');$('#mobile-controls').classList.remove('show');toggleStudio(false)}
function setupMobileLook(){let last=null;$('#world').addEventListener('touchstart',e=>{if(innerWidth>=700||!entered||$('#studio').classList.contains('open'))return;last={x:e.touches[0].clientX,y:e.touches[0].clientY}},{passive:true});$('#world').addEventListener('touchmove',e=>{if(!last)return;const q=e.touches[0];valley.look(q.clientX-last.x,q.clientY-last.y);last={x:q.clientX,y:q.clientY}},{passive:true});$('#world').addEventListener('touchend',()=>last=null);const pad=$('#joystick');let rect;pad.addEventListener('pointerdown',e=>{pad.setPointerCapture(e.pointerId);rect=pad.getBoundingClientRect();moveJoy(e)});pad.addEventListener('pointermove',e=>{if(e.buttons)moveJoy(e)});pad.addEventListener('pointerup',()=>{valley.move.x=valley.move.y=0;pad.querySelector('span').style.transform='translate(-50%,-50%)'});function moveJoy(e){const x=e.clientX-rect.left-rect.width/2,y=e.clientY-rect.top-rect.height/2;const d=Math.min(29,Math.hypot(x,y)),a=Math.atan2(y,x),dx=Math.cos(a)*d,dy=Math.sin(a)*d;pad.querySelector('span').style.transform=`translate(calc(-50% + ${dx}px),calc(-50% + ${dy}px))`;valley.move.x=dx/29;valley.move.y=-dy/29}}
init();
