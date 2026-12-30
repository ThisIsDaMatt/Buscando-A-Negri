import { clamp, LENGTH, type Track } from './track.ts';

export type Input = {gas:boolean; brake:boolean; steer:number};
const ratios = [0,25,35,45,54,63,72,80,94];
export const gearAt = (v:number) => ratios.findIndex((n,i)=>i>0&&v<=n);
export function revFraction(v:number){
	const gear=gearAt(v);
	const low=gear===1?.18:.71;
	return low+(1-low)*(v-ratios[gear-1])/(ratios[gear]-ratios[gear-1]);
}
const car = (s:number,x:number) => ({s,x,v:0,lateral:0,steer:0,off:false,brake:false});
export type Car = ReturnType<typeof car>;

export class Race {
	track:Track;
	player=car(-6,-2.5);
	rival=car(0,2.5);
	elapsed=0;
	result: 'won'|'lost'|null = null;
	constructor(track:Track){this.track=track;}
	step(dt:number, keys:Input){
		if(this.result) return;
		const p=this.player, r=this.rival;
		const road=this.track.at(p.s);
		const gap=r.s-p.s;
		// The car follows the road's local frame. Steering sets a slip angle;
		// excess lateral acceleration carries it to the outside of the corner.
		p.steer += (keys.steer-p.steer)*(1-Math.exp(-dt*8));
		p.off = Math.abs(p.x)>road.width+.45;
		p.brake = keys.brake;
		const slipstream = gap>4 && gap<26 && Math.abs(p.x-r.x)<2.6;
		const throttle = keys.gas ? 14.3*(1-(p.v/94)**2)+(slipstream?1.6:0) : -1.8-.0007*p.v*p.v;
		const yawLoad = p.v*p.v*road.bend;
		const overload = Math.max(0,Math.abs(yawLoad)-31);
		const drag = p.off ? 3 + p.v*.53 : Math.min(9,overload*.055);
		p.v=clamp(p.v + dt*((p.brake ? -29-.0015*p.v*p.v : throttle)-drag-9.81*road.dir.y),0,94);
		const lateralTarget = Math.min(10,p.v*.29)*p.steer - clamp(yawLoad*.102,-6,6);
		p.lateral += dt*((lateralTarget-p.lateral)*(p.off?3.8:6.3)-Math.sign(yawLoad)*Math.min(110,overload));
		p.lateral=clamp(p.lateral,-p.v*.55,p.v*.55);
		p.x+=dt*p.lateral;
		const edge=road.width+3.1;
		if(Math.abs(p.x)>edge){
			p.x=Math.sign(p.x)*edge;
			p.lateral*=-.22;
			p.v*=Math.exp(-dt*2.8);
		}
		const forward = Math.sqrt(Math.max(0,p.v*p.v-p.lateral*p.lateral));
		p.s+=dt*forward/clamp(1-p.x*road.bend,.84,1.18);

		const plan=this.track.advice(r.s,18);
		const target=Math.min(80,plan.speed*.91);
		r.brake=r.v>target+.6;
		const power=r.s<210?14.5:12;
		r.v=clamp(r.v+dt*(r.brake?-25:Math.min(power*(1-(r.v/87)**2),(target-r.v)*6)),0,82);
		let line=clamp(this.track.at(r.s+18).bend*105,-2.3,2.3);
		if(r.s<85) line=2.5;
		if(Math.abs(gap)<15 && Math.abs(line-p.x)<3) line=p.x<0?2.8:-2.8;
		r.lateral=clamp((line-r.x)*2,-4,4);
		r.x+=r.lateral*dt;
		r.s+=r.v*dt;
		// Side contact, or a slower car blocking a pass.
		if(Math.abs(r.s-p.s)<4.7 && Math.abs(r.x-p.x)<2.18){
			if(Math.abs(gap)>=4.65){
				if(gap>0){ p.s=r.s-4.7; p.v=Math.min(p.v,r.v); }
				else {r.s=p.s-4.7; r.v=Math.min(r.v,p.v);}
			}else{
				p.x=r.x+(p.x<r.x?-2.18:2.18);
				p.lateral=0;
			}
		}
		this.elapsed+=dt;
		if(Math.max(p.s,r.s)>=LENGTH) this.result=p.s>r.s?'won':'lost';
	}
}
