import { buildTrack, clamp, corners, LENGTH, type Track } from './track.ts';
import { Race, gearAt, revFraction } from './race.ts';
import { createView } from './view.ts';

const el=(id:string)=>document.getElementById(id)!;
const start=el('start') as HTMLButtonElement;
const audio=el('audio'), blur=el('blur');
const clock=(time:number)=>new Date(time*1000).toISOString().slice(15,23);
const map=(el('map') as HTMLCanvasElement).getContext('2d')!;
const format=(n:number)=>Math.round(n*3.6);
const motion=matchMedia('(prefers-reduced-motion: reduce)');
blur.setAttribute('aria-pressed',String(!motion.matches));
blur.hidden=motion.matches;
motion.addEventListener('change',()=>{blur.hidden=motion.matches;blur.setAttribute('aria-pressed',String(!motion.matches));});
let sound:AudioContext|undefined,volume:GainNode, motor:OscillatorNode, filter:BiquadFilterNode;
function engine(){
	if(!window.AudioContext||sound)return;
	sound=new AudioContext();
	volume=sound.createGain();volume.gain.value=0;
	filter=sound.createBiquadFilter();
	motor=sound.createOscillator();
	const harmonics=new Float32Array([0,.42,.15,1,.47,.22,.57,.31,.22,.31,.14,.12,.21]);
	motor.setPeriodicWave(sound.createPeriodicWave(new Float32Array(harmonics.length),harmonics));
	motor.frequency.value=48;
	motor.connect(filter).connect(volume).connect(sound.destination);motor.start();
}
function rev(speed:number,gas:boolean,running:boolean){
	if(!sound)return;
	const t=sound.currentTime;
	const hz=revFraction(speed)*215;
	motor.frequency.setTargetAtTime(hz,t,.036);
	filter.frequency.setTargetAtTime(hz*(gas?10:4),t,.055);
	volume.gain.setTargetAtTime(running&&audio.ariaPressed==='true'?(gas?.081:.036):0,t,.055);
}
for(const b of [audio,blur]) b.onclick=()=>{b.ariaPressed=String(b.ariaPressed!=='true');};

function miniMap(track:Track){
	const xy=(s:number)=>{
		const v=track.at(s).p;
		return [203+(v.z-676)*.17,168+(v.x-225)*.17];
	};
	const path=new Path2D();
	for(let s=0;s<LENGTH;s+=8){const [x,y]=xy(s);path.lineTo(x,y);}
	path.closePath();
	return (race:Race)=>{
		map.clearRect(0,0,400,330);map.lineJoin='round';
		for(const [w,c] of [[15,'#101821aa'],[6,'#f0efeb']] as const){
			map.strokeStyle=c;map.lineWidth=w;map.stroke(path);
		}
		for(const [s,c] of [[race.rival.s,'#227bff'],[race.player.s,'#ff4126']] as const){
			const [x,y]=xy(s);map.beginPath();map.arc(x,y,11,0,Math.PI*2);
			map.fillStyle=c;map.fill();map.lineWidth=4;map.strokeStyle='#fff';map.stroke();
		}
	};
}

async function init(){
	const response=await fetch('/Spa.csv');
	if(!response.ok)throw Error('Spa.csv');
	const track=buildTrack(await response.text());
	const draw=await createView(el('world') as HTMLCanvasElement,track);
	const drawMap=miniMap(track);
	let race=new Race(track);
	let state:'menu'|'count'|'race'|'pause'|'finish'='menu';
	let countdown=0,last=performance.now(),dirty=true,accum=0;
	let cockpit=false;
	function changeView(){
		cockpit=!cockpit;
		el('view').ariaPressed=String(cockpit);
		dirty=true;
	}
	el('view').onclick=changeView;
	let record=0;
	try{record=Number(localStorage.getItem('spa-best'))||0;}catch{}
	const keys=new Set<string>();
	const pads=document.querySelectorAll<HTMLButtonElement>('[data-key]');
	function resetKeys(){keys.clear();pads.forEach(p=>p.classList.remove('active'));}
	function setMode(mode:typeof state){
		state=mode;dirty=true;
		el('game').dataset.mode=mode;
		el('panel').hidden=mode!=='pause'&&mode!=='finish';
		el('hud').hidden=mode==='menu'||mode==='finish';
		el('pause').hidden=mode!=='race'&&mode!=='count';
		el('view').hidden=el('pause').hidden;
		el('resume').hidden=mode!=='pause';
		if(mode!=='race'&&mode!=='count'){resetKeys();rev(0,false,false);}
		if(mode==='menu')race=new Race(track);
		if(mode==='pause'){
			el('outcome').textContent='Pausa';
			el('summary').textContent='Dirección asistida. Frena cuando el aviso se ponga rojo y gira hacia el interior de la curva.';
			el('resume').focus();
		}
		if(mode==='finish'){
			const win=race.result==='won';
			if(win&&(!record||race.elapsed<record)){
				record=race.elapsed;
				try{localStorage.setItem('spa-best',String(record));}catch{}
			}
			el('outcome').textContent=win?'¡Victoria!':'Ganó ByDaviiz';
			const delta=Math.round(Math.abs(race.rival.s-race.player.s));
			el('summary').textContent=win?'Tu vuelta · '+clock(race.elapsed)+'  /  Récord · '+clock(record):
				'ByDaviiz cruzó la meta en '+clock(race.elapsed)+'. Te faltaban '+delta+' m.';
			el('restart').focus();
		}
		last=performance.now();
	}
	function launch(){
		engine();void sound?.resume();
		resetKeys();race=new Race(track);countdown=3;accum=0;
		setMode('count');
	}
	function pause(){
		if(state==='race'||state==='count')setMode('pause');
		else if(state==='pause')setMode(countdown>0?'count':'race');
	}
	el('pause').onclick=pause;el('resume').onclick=pause;
	start.onclick=launch;el('restart').onclick=launch;el('leave').onclick=()=>setMode('menu');
	window.addEventListener('keydown',e=>{
		if(document.querySelector('dialog')!.open)return;
		if(e.code==='Escape'||e.code==='KeyP'){if(!e.repeat)pause();return;}
		if(e.code==='Enter'&&state==='menu'&&!e.repeat&&document.activeElement===document.body){launch();return;}
		if(state!=='race'&&state!=='count')return;
		if(e.code==='KeyC'&&!e.repeat)changeView();
		if(['ArrowUp','ArrowDown','ArrowRight','ArrowLeft','KeyW','KeyA','KeyS','KeyD','Space'].includes(e.code)){
			e.preventDefault();keys.add(e.code);
		}
	});
	window.addEventListener('keyup',e=>keys.delete(e.code));
	window.addEventListener('blur',()=>{if(state==='race'||state==='count')pause();});
	document.addEventListener('visibilitychange',()=>{if(document.hidden&&(state==='race'||state==='count'))pause();});
	window.addEventListener('resize',()=>{dirty=true;});
	for(const pad of pads){
		const key=pad.dataset.key!;
		pad.onpointerdown=e=>{
			e.preventDefault();pad.setPointerCapture(e.pointerId);keys.add(key);pad.classList.add('active');
		};
		pad.onlostpointercapture=()=>{keys.delete(key);pad.classList.remove('active');};
		pad.oncontextmenu=e=>e.preventDefault();
	}
	const has=(a:string,b:string)=>keys.has(a)||keys.has(b);
	function tick(now:number){
		const dt=clamp((now-last)/1000,0,.12);last=now;
		const racing=state==='race'||state==='count';
		if(!dirty&&!racing){requestAnimationFrame(tick);return;}
		dirty=false;
		const p=race.player,r=race.rival;
		const gas=has('ArrowUp','KeyW');
		if(state==='count'){
			countdown-=dt;
			if(countdown<=0)setMode('race');
		}else if(state==='race'){
			const input={gas,brake:has('ArrowDown','KeyS')||keys.has('Space'),
				steer:Number(has('ArrowRight','KeyD'))-Number(has('ArrowLeft','KeyA'))};
			accum+=dt;
			while(accum>=1/90){race.step(1/90,input);accum-=1/90;}
			if(race.result)setMode('finish');
		}
		const label=draw(p,r,state==='menu',blur.ariaPressed==='true',cockpit);
		if(racing&&!race.result){
			rev(p.v,gas,true);
			const gap=r.s-p.s,tag=el('tag');
			tag.hidden=gap>95||gap<0||label.z>1||Math.abs(label.x)>.94;
			tag.style.left=(label.x+1)*50+'%';tag.style.top=(1-label.y)*50+'%';
			el('pos').textContent=gap>0?'2/2':'1/2';
			el('gap').textContent='ByDaviiz '+(gap>0?'+':'−')+Math.round(Math.abs(gap))+' m';
			el('time').textContent=clock(race.elapsed);
			el('speed').textContent=String(format(p.v));
			el('gear').textContent=String(gearAt(p.v));
			el('rpm').style.width=revFraction(p.v)*100+'%';
			el('progress').firstElementChild!.setAttribute('style','width:'+Math.max(0,p.s/LENGTH*100)+'%');
			el('lights').textContent=state==='count'?String(Math.ceil(countdown)):race.elapsed<.82?'¡YA!':'';
			drawMap(race);
			const next=corners.find(c=>c[0]>=p.s)??corners.at(-1)!;
			el('corner').textContent=next[1]+' · '+Math.round(next[0]-p.s)+' m';
			const plan=track.advice(p.s,21);
			const brake=p.v>plan.speed*.97;
			const prompt=el('prompt');
			prompt.classList.toggle('warn',p.off||brake);
			const arrow=plan.bend>0?'↱':'↰';
			const distance=plan.distance>24?' · '+plan.distance+' m':'';
			prompt.textContent=p.off?'Vuelve a pista '+(p.x>0?'←':'→'):
				plan.target<77&&p.v>plan.target*.72?
				(brake?'Frena  ':'')+arrow+'  '+format(plan.target)+' km/h'+distance:
				gap>4&&gap<26&&Math.abs(p.x-r.x)<2.6?'Rebufo':'';
		}
		requestAnimationFrame(tick);
	}
	tick(performance.now());
	el('ready').textContent='Iniciar carrera';start.disabled=false;
}

el('credits').onclick=()=>document.querySelector('dialog')!.showModal();
init().catch(error=>{
	console.error(error);
	el('ready').textContent='Reintentar';start.disabled=false;
	start.onclick=()=>location.reload();
	el('error').hidden=false;
	el('error').textContent='No se pudo cargar el circuito. Comprueba la conexión y la aceleración gráfica WebGL 2.';
});
