import {Valley,DEFAULT_WORLD} from './world.js';

const clone=o=>JSON.parse(JSON.stringify(o));
const key='elsewhere-worlds-v1';
const config=clone(DEFAULT_WORLD);let valley;let entered=false;let toastTimer;let audio;
const $=s=>document.querySelector(s);

class Soundscape{
  constructor(){this.element=$('#valley-audio');this.element.volume=0;this.enabled=false;this.fadeTimer=null}
  async start(){try{clearInterval(this.fadeTimer);this.element.volume=0;await this.element.play();this.enabled=true;config.sound=true;this.update();const started=performance.now();this.fadeTimer=setInterval(()=>{this.element.volume=Math.min(.86,(performance.now()-started)/900*.86);if(this.element.volume>=.86)clearInterval(this.fadeTimer)},35);return true}catch(error){console.warn('Valley ambience could not start:',error);showToast('Tap the sound button to start valley ambience.');return false}}
  stop(){clearInterval(this.fadeTimer);if(!this.enabled){this.element.pause();this.element.volume=0;return}const initial=this.element.volume,started=performance.now();this.enabled=false;config.sound=false;this.update();this.fadeTimer=setInterval(()=>{const progress=Math.min(1,(performance.now()-started)/320);this.element.volume=initial*(1-progress);if(progress===1){clearInterval(this.fadeTimer);this.element.pause()}},25)}
  async set(on){if(on)return this.start();this.stop();return false}
  update(){const on=this.enabled;$('#sound-toggle').setAttribute('aria-label',on?'Turn ambient sound off':'Turn ambient sound on');$('#sound-toggle .sound-state').textContent=on?'Sound on':'Sound off';$('#sound-toggle').classList.toggle('sound-on',on)}
  setWeather(){ }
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
  $('#enter-world').addEventListener('click',()=>{entered=true;valley.beginWalkIn();audio.start();$('#experience').classList.add('exploring');$('#intro').style.opacity='0';$('#intro').style.transform='translateY(calc(-46% + 12px))';$('#intro').style.pointerEvents='none';$('#world-hud').style.opacity='1';$('#world-hud').setAttribute('aria-hidden','false');$('#mobile-controls').classList.toggle('show',innerWidth<700);$('#mobile-controls').setAttribute('aria-hidden','false')});
  $('#leave-world').addEventListener('click',leave);$('#reset-walk').addEventListener('click',()=>{valley.resetWalk();showToast('Back to the start of the trail.')});$('#studio-open').addEventListener('click',()=>toggleStudio(true));$('#studio-close').addEventListener('click',()=>toggleStudio(false));
  addEventListener('keydown',e=>{valley.keys[e.code]=true;if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault();if(e.code==='Escape'&&$('#studio').classList.contains('open'))toggleStudio(false)});addEventListener('keyup',e=>{valley.keys[e.code]=false});
  let pointerLook=null;$('#world').addEventListener('pointerdown',e=>{if(!entered||$('#studio').classList.contains('open'))return;pointerLook={x:e.clientX,y:e.clientY};$('#world').setPointerCapture(e.pointerId)});$('#world').addEventListener('pointermove',e=>{if(!pointerLook)return;valley.look(e.clientX-pointerLook.x,e.clientY-pointerLook.y);pointerLook={x:e.clientX,y:e.clientY}});const endLook=()=>pointerLook=null;$('#world').addEventListener('pointerup',endLook);$('#world').addEventListener('pointercancel',endLook);$('#world').addEventListener('wheel',e=>{if(!entered)return;valley.cameraDistance= Math.max(4,Math.min(8,(valley.cameraDistance||5.7)+e.deltaY*.004))},{passive:true});
  $('#time-choices').addEventListener('click',e=>{const b=e.target.closest('[data-time]');if(!b)return;config.timeOfDay=b.dataset.time;valley.setTime(config.timeOfDay);reflectControls()});
  $('#weather-choices').addEventListener('click',e=>{const b=e.target.closest('[data-weather]');if(!b)return;config.weather=b.dataset.weather;valley.setWeather(config.weather);audio.setWeather(config.weather);reflectControls()});
  $('#greenery').addEventListener('input',e=>{config.vegetation.density=Number(e.target.value);valley.setDensity(config.vegetation.density);reflectControls()});$('#wind').addEventListener('input',e=>{config.wind=Number(e.target.value);valley.setWind(config.wind);reflectControls()});
  $('#sound-toggle').addEventListener('click',async()=>{if(!audio.enabled)await audio.start();else audio.stop()});
  $('#save-world').addEventListener('click',()=>{const list=getSaved();const item={...clone(config),id:`valley-${Date.now()}`,name:'Living Valley'};list.unshift(item);persist(list.slice(0,8));refreshSaved();showToast('This moment is saved.');});
  setupMobileLook();
}
function toggleStudio(open){$('#studio').classList.toggle('open',open);$('#studio').setAttribute('aria-hidden',String(!open))}
function leave(){entered=false;audio.stop();valley.returnToWelcome();$('#experience').classList.remove('exploring');$('#intro').style.opacity='1';$('#intro').style.transform='translateY(-46%)';$('#intro').style.pointerEvents='auto';$('#world-hud').style.opacity='0';$('#world-hud').style.pointerEvents='none';$('#world-hud').setAttribute('aria-hidden','true');$('#mobile-controls').classList.remove('show');toggleStudio(false)}
function setupMobileLook(){const pad=$('#joystick');let rect;pad.addEventListener('pointerdown',e=>{pad.setPointerCapture(e.pointerId);rect=pad.getBoundingClientRect();moveJoy(e)});pad.addEventListener('pointermove',e=>{if(e.buttons)moveJoy(e)});pad.addEventListener('pointerup',()=>{valley.move.x=valley.move.y=0;pad.querySelector('span').style.transform='translate(-50%,-50%)'});function moveJoy(e){const x=e.clientX-rect.left-rect.width/2,y=e.clientY-rect.top-rect.height/2;const d=Math.min(29,Math.hypot(x,y)),a=Math.atan2(y,x),dx=Math.cos(a)*d,dy=Math.sin(a)*d;pad.querySelector('span').style.transform=`translate(calc(-50% + ${dx}px),calc(-50% + ${dy}px))`;valley.move.x=dx/29;valley.move.y=-dy/29}}
init();
