import { CatmullRomCurve3, Vector3 } from 'three';

export const LENGTH = 7004;
export const STEP = 2;
export const wrap = (s: number) => ((s % LENGTH) + LENGTH) % LENGTH;
export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

// Official plan, distances and altitudes in metres. Interpolate without overshooting the crests.
const elevations = [
	[0,418], [220,424], [310,419], [690,403], [890,391], [1130,415], [1490,446],
	[2200,463], [2470,470], [2870,455], [3110,438], [3600,402], [4280,377],
	[4740,375], [5100,373], [5700,388], [6000,398], [6540,408], [7004,418],
];
function altitude(s: number) {
	const slope = (i: number) => {
		const a = elevations[i], b = elevations[i+1];
		return (b[1]-a[1])/(b[0]-a[0]);
	};
	const tangent = (i: number) => {
		const n = elevations.length - 1;
		const l = slope((i+n-1)%n), r = slope(i%n);
		return l*r <= 0 ? 0 : 2*l*r/(l+r);
	};
	const i = elevations.findIndex(p => p[0] > s)-1;
	const [x,y] = elevations[i], [end, next] = elevations[i+1];
	const h = end-x, t = (s-x)/h;
	return y + (next-y)*t*t*(3-2*t) + h*t*(1-t)*((1-t)*tangent(i)-t*tangent(i+1));
}

export const corners: [number,string][] = [
	[220,'La Source'], [890,'Eau Rouge'], [1060,'Raidillon'], [1420,'Kemmel'],
	[2250,'Les Combes'], [2490,'Malmedy'], [2860,'Bruxelles'], [3120,'Speaker’s Corner'],
	[3710,'Pouhon'], [4370,'Fagnes'], [4780,'Campus'], [5000,'Paul Frère'],
	[5660,'Courbe du Bois'], [6040,'Blanchimont'], [6580,'Bus Stop'], [7004,'Meta'],
];

export function buildTrack(csv: string) {
	const rows = csv.trim().split('\n').slice(1).map(l => l.split(',').map(Number));
	// The TUM centreline starts about 175 m before the zero on the circuit plan.
	const pts = rows.map((_, i) => {
		const p = new Vector3();
		for(let k=-2;k<=2;k++){
			const row = rows[(i+35+k)%rows.length];
			const w = [1,4,6,4,1][k+2]/16;
			p.x += row[0]*w; p.z -= row[1]*w;
		}
		return p;
	});
	const curve = new CatmullRomCurve3(pts,true);
	curve.arcLengthDivisions = 7004;
	// Account for vertical travel so a complete 3D lap measures 7004 m.
	let horizontal = 0;
	for(let s=0;s<LENGTH;s+=STEP){
		const rise=altitude(wrap(s+STEP))-altitude(s);
		horizontal+=Math.sqrt(STEP*STEP-rise*rise);
	}
	const scale = horizontal/curve.getLength();
	const samples = Array.from({length: LENGTH/STEP}, (_, i) => {
		const s = i*STEP, u = s/LENGTH;
		const p = curve.getPointAt(u).multiplyScalar(scale);
		p.y = altitude(s) - 418;
		const index = curve.getUtoTmapping(u,0)*rows.length;
		const row = rows[(Math.round(index)+35)%rows.length];
		// Leave room for two open-wheel cars where the digitised edges narrow.
		const width = clamp((row[2]+row[3])/2, 5.5, 7.8);
		return {p, width, dir: new Vector3(), right: new Vector3(), bend: 0, limit: 0};
	});
	const at = (s: number) => samples[Math.floor(wrap(s)/STEP)];
	for(let i=0;i<samples.length;i++){
		const s = i*STEP, a = samples[i];
		a.dir.subVectors(at(s+4).p,at(s-4).p).normalize();
		a.right.set(-a.dir.z,0,a.dir.x).normalize();
		a.width = (at(s-8).width + a.width*2 + at(s+8).width)/4;
	}
	for(let i=0;i<samples.length;i++){
		const a = samples[i], s = i*STEP;
		a.bend = at(s+8).dir.clone().sub(at(s-8).dir).dot(a.right)/16;
		a.limit = clamp(Math.sqrt(31/Math.max(.0001,Math.abs(a.bend))), 18, 92);
	}
	function frame(s: number) {
		const t = wrap(s)/STEP, i = Math.floor(t);
		const a = samples[i], b = samples[(i+1)%samples.length];
		return {
			p:a.p.clone().lerp(b.p,t-i),
			dir:a.dir.clone().lerp(b.dir,t-i).normalize(),
			right:a.right.clone().lerp(b.right,t-i).normalize(),
		};
	}
	function pos(s: number, side=0, height=0) {
		const {p,right} = frame(s);
		p.y += height;
		return p.addScaledVector(right,side);
	}
	// Integrate a braking envelope backwards from each upcoming apex.
	function advice(s: number, decel=23) {
		let speed=92, target=92, distance=0, bend=0;
		for(let d=0;d<=210;d+=4) {
			const a=at(s+d), cap=Math.sqrt(a.limit*a.limit+2*decel*d);
			if(cap < speed) { speed=cap; distance=d; target=a.limit; bend=a.bend; }
		}
		return {speed,target,distance,bend};
	}
	return {samples,at,frame,pos,advice};
}
export type Track = ReturnType<typeof buildTrack>;
