import * as T from 'three';
import { type Track, LENGTH, STEP, clamp } from './track.ts';
import { random, canvas, texture, surface, pine, sign } from './textures.ts';

const V=T.Vector3;
type Material=T.Material;
type Section = {p:T.Vector3; right:T.Vector3; width:number; bend:number};
type Point=(a:Section,s:number)=>[number,number];
const solid=(color:number,map:T.Texture|null=null)=>new T.MeshLambertMaterial({color,map,side:T.DoubleSide});

export function surroundings(scene:T.Scene,track:Track){
	const road=solid(0xffffff,surface(false)),grass=solid(0xffffff,surface(true));
	const white=solid(0xffffff), red=solid(0xd32222), black=solid(0x1a1d20);
	const metal=solid(0xa5a9af), concrete=solid(0xb9b9af);
	const curbCanvas=canvas(64,256);
	curbCanvas.fillStyle='#f6c724';curbCanvas.fillRect(0,0,64,256);
	curbCanvas.fillStyle='#da2318';curbCanvas.fillRect(0,0,64,128);
	for(let i=0;i<256;i+=16){ curbCanvas.fillStyle='#0003';curbCanvas.fillRect(0,i,64,2); }
	const kerb=solid(0xffffff,texture(curbCanvas));
	const fenceCanvas=canvas(128,128);
	fenceCanvas.strokeStyle='#585c60';fenceCanvas.lineWidth=1.4;
	for(let i=-128;i<=256;i+=16){
		fenceCanvas.moveTo(i,0);fenceCanvas.lineTo(i+128,128);
		fenceCanvas.moveTo(i,0);fenceCanvas.lineTo(i-128,128);
	}
	fenceCanvas.stroke();
	const wire=solid(0xffffff,texture(fenceCanvas));
	wire.alphaTest=.33;
	const armco=canvas(128,16);
	for(let j=0;j<128;j++){
		const v=134+Math.sin(j*.14726)*67;
		armco.fillStyle='rgb('+v+','+(v+5)+','+(v+10)+')';armco.fillRect(j,0,1,16);
	}
	const rail=solid(0xffffff,texture(armco));
	const firs=Array.from({length:3},(_,i)=>new T.MeshLambertMaterial({
		map:pine(i),alphaTest:.46,side:T.DoubleSide,color:0xe6efdb,
	}));
	const trunkPlane=new T.PlaneGeometry(1,1).translate(0,.5,0);
	const cube=new T.BoxGeometry(), quad=new T.PlaneGeometry();
	const tmp=new T.Object3D();
	const batches=new Map<Material,T.Matrix4[]>();
	const orient=(s:number)=>Math.atan2(track.at(s).dir.x,track.at(s).dir.z);
	function box(s:number,x:number,y:number,w:number,h:number,d:number,material:Material){
		tmp.position.copy(track.pos(s,x,y));
		tmp.rotation.set(0,orient(s),0);
		tmp.scale.set(w,h,d);tmp.updateMatrix();
		if(!batches.has(material)) batches.set(material,[]);
		batches.get(material)!.push(tmp.matrix.clone());
	}
	function flush(){
		for(const [mat,items] of batches){
			const mesh=new T.InstancedMesh(mat===firs[0]||mat===firs[1]||mat===firs[2]?trunkPlane:cube,mat,items.length);
			items.forEach((m,i)=>mesh.setMatrixAt(i,m));
			mesh.receiveShadow=true;mesh.castShadow=mat!==white;
			scene.add(mesh);
		}
		batches.clear();
	}
	function board(s:number,x:number,y:number,w:number,h:number,map:T.Texture,angle=0){
		const mesh=new T.Mesh(quad,new T.MeshBasicMaterial({map}));
		mesh.position.copy(track.pos(s,x,y));mesh.rotation.y=orient(s)+Math.PI+angle;
		mesh.scale.set(w,h,1);scene.add(mesh);
	}
	function strip(start:number,end:number,a:Point,b:Point,mat:Material,period=10,across=1){
		const coords:number[]=[], uv:number[]=[], idx:number[]=[];
		for(let s=start;s<=end;s+=STEP){
			const row=track.at(s);
			for(const fn of [a,b]){
				const [offset,h]=fn(row,s);
				coords.push(row.p.x+row.right.x*offset,row.p.y+h,row.p.z+row.right.z*offset);
				uv.push(fn===a?0:across,s/period);
			}
			const i=coords.length/3-2;
			if(i>0)idx.push(i-2,i-1,i,i,i-1,i+1);
		}
		const g=new T.BufferGeometry();
		g.setAttribute('position',new T.Float32BufferAttribute(coords,3));
		g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
		g.setIndex(idx);g.computeVertexNormals();
		const mesh=new T.Mesh(g,mat);mesh.receiveShadow=true;
		mesh.castShadow=mat===rail||mat===concrete;
		scene.add(mesh);
	}
	const pit=(s:number)=>s<135||s>6720;
	const barrier=(a:Section,s:number,side:number)=>side*(a.width+5+(pit(s)?0:clamp(-a.bend*330*side,0,7)));
	const terrain=buildTerrain(scene,track,grass.map!);
	// Reject foliage near another portion of track (especially La Source and Bus Stop).
	const grid=new Map<string,T.Vector3[]>();
	function cell(x:number,z:number){return Math.floor(x/24)+','+Math.floor(z/24);}
	for(let s=0;s<LENGTH;s+=6){
		const p=track.at(s).p, k=cell(p.x,p.z);
		if(!grid.has(k))grid.set(k,[]);
		grid.get(k)!.push(p);
	}
	function clear(p:T.Vector3){
		for(let x=-24;x<=24;x+=24)for(let z=-24;z<=24;z+=24){
			const pts=grid.get(cell(p.x+x,p.z+z));
			if(pts?.some(q=>(p.x-q.x)**2+(p.z-q.z)**2<23**2))return false;
		}
		return true;
	}
	for(let start=0;start<LENGTH;start+=200){
		const end=Math.min(start+200,LENGTH);
		strip(start,end,a=>[-a.width,0],a=>[a.width,0],road,22);
		for(const side of [-1,1]){
			const edge=(dx:number,h:number):Point=>a=>[(a.width+dx)*side,h];
			const wall=(h:number):Point=>(a,s)=>[barrier(a,s,side),h];
			strip(start,end,edge(-.23,.019),edge(-.035,.019),white);
			strip(start,end,edge(0,-.015),wall(-.025),grass,8);
			strip(start,end,wall(-.06),wall(1.05),rail,3);
			strip(start,end,wall(1.04),wall(3.15),wire,2.1);
			strip(start,end,wall(-.12),a=>[side*Math.min(42,Math.max(18,.85/Math.abs(a.bend))),-.6],grass,10,3);
			// Raised red and yellow rumble strips only at turns and corner exits.
			let kerbStart=-1;
			for(let s=start;s<=end;s+=STEP){
				const turn=track.at(s+12).bend*side>.0027||track.at(s-25).bend*side<-.004;
				if(turn&&kerbStart<0)kerbStart=s;
				if((!turn||s===end)&&kerbStart>=0){
					if(s>kerbStart)strip(kerbStart,s,edge(0,.013),edge(1.05,.085),kerb,4);
					kerbStart=-1;
				}
				if(s%6===0)box(s,barrier(track.at(s),s,side),1.61,.12,3.25,.12,metal);
			}
			for(let s=start;s<end;s+=1.15){
				if(pit(s)||s>6680||s<165)continue;
				const offset=23+random()**1.5*95;
				const p=track.pos(s,side*offset);
				if(!clear(p))continue;
				const height=9+random()*16+(offset-18)*.18;
				p.y=terrain(p.x,p.z)-1.8;
				const material=firs[Math.floor(random()*3)];
				if(!batches.has(material))batches.set(material,[]);
				const angle=random()*Math.PI;
				for(let j=0;j<2;j++){
					tmp.position.copy(p);tmp.rotation.set(0,angle+j*Math.PI/2,0);
					tmp.scale.set(height*(.36+random()*.24),height,1);tmp.updateMatrix();
					batches.get(material)!.push(tmp.matrix.clone());
				}
			}
		}
		flush();
	}
	// The garage block and covered grandstand flank the starting straight.
	const windows=solid(0x324654),cream=solid(0xe5e1d4);
	const people=canvas(512,192);
	people.fillStyle='#252935';people.fillRect(0,0,512,192);
	for(let j=0;j<5;j++)for(let i=0;i<28;i++){
		people.fillStyle=['#222837','#eae7dc','#a51315','#d17530','#60666c','#233462'][Math.floor(random()*6)];
		const y=j*38+random()*5;
		people.fillRect(i*18,y+11,16,23);
		people.fillStyle='#b5967d';people.fillRect(i*18+3,y,10,11);
	}
	const stands=solid(0xffffff,texture(people));
	for(let s=-260;s<112;s+=12){
		box(s,24,5.8,9,12,12.1,concrete);
		box(s,19.38,7.7,.4,5.4,11.9,windows);
		box(s,19.36,2,.4,4,10,black);
		box(s,18.85,5,1.6,.46,12,red);
		box(s,18.8,11.7,2,.64,12,cream);
		box(s,19,7.8,.35,5.6,.3,white);
		box(s,-20,6.2,4,8,12,stands);
		box(s,-16,10.7,12,.72,12.02,black);
		box(s,-15,7.2,5,.25,12,metal);
		box(s,-23,7,1,14,12,black);
		box(s,-17,13,13,.52,12.2,metal);
		box(s,-12,6.5,.23,13,.23,concrete);
		for(let j=0;j<4;j++) box(s,-14-j,1.5+j*.95,1.2,3+j*1.9,12,stands);
	}
	for(let s=-116;s<=20;s+=8){
		const x=s%16===0?2.5:-2.5;
		box(s,x,.027,2.6,.024,.14,white);
		for(const side of [-1,1])box(s-.58,x+1.24*side,.028,.12,.024,1.3,white);
	}
	for(let i=0;i<32;i++)for(let j=0;j<3;j++){
		box(-.44+j*.42,-6.51+i*.42,.025,.425,.018,.423,(i+j)%2?white:black);
	}
	const banners=[sign('SPA   /   FRANCORCHAMPS','#fff','#18212b'),sign('BUSCANDO   A   NEGRI','#fff','#bb261b'),sign('DRS    //    +30.000','#16191d','#f7b724')];
	for(const [i,s] of [48,728,1440,2060,3520,4580,5480,6390].entries()){
		box(s,0,7.6,24,2.7,.95,black);
		for(const side of [-1,1])box(s,10.4*side,3.6,.63,7.2,.9,metal);
		board(s-.5,0,7.6,23.8,2.52,banners[i%3]);
	}
	const boards=[50,100,150].map(n=>sign(String(n),'#10171c','#f5f6f0',256,144));
	for(const apex of [220,2250,2850,3700,4370,4780,6580]){
		const side=[3700].includes(apex)?1:-1;
		for(const [i,tex] of boards.entries()){
			const s=apex-(i+1)*50, x=(track.at(s).width+2)*side;
			board(s,x,1.2,2.1,1.22,tex);
			box(s,x,.35,.12,.7,.12,metal);
		}
	}
	flush();
}

// A shared height field keeps terrain continuous between adjacent legs of the
// circuit. Blend neighbouring heights far away, keeping a cutout under the road.
function buildTerrain(scene:T.Scene,track:Track,map:T.Texture){
	const step=10,nx=247,nz=315,west=-990,north=-880;
	const field=new Float32Array(nx*nz);
	const material=solid(0x8b976c,map);
	const points=track.samples.filter((_,i)=>i%5===0).map(a=>a.p);
	for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
		const x=west+i*step,z=north+j*step;
		let best=Infinity,base=0,sum=0,weight=0;
		for(const p of points){
			const d=(p.x-x)**2+(p.z-z)**2;
			if(d<best){best=d;base=p.y;}
			if(d<90000){
				const w=1/(d+64)**2;
				sum+=p.y*w;weight+=w;
			}
		}
		const distance=Math.sqrt(best);
		const wave=Math.sin(x*.017+z*.009)*.07+Math.cos(z*.033)*.054;
		const slope=Math.max(0,distance-18)*(.24+wave);
		field[j*nx+i]=(weight?sum/weight:base)-2.3+slope;
	}
	const sample=(x:number,z:number)=>{
		const u=clamp((x-west)/step,0,nx-2),v=clamp((z-north)/step,0,nz-2);
		const a=Math.floor(u),b=Math.floor(v),k=a+b*nx;
		return (field[k]*(1-u+a)+field[k+1]*(u-a))*(1-v+b)
			+(field[k+nx]*(1-u+a)+field[k+nx+1]*(u-a))*(v-b);
	};
	for(let j=0;j<nz-1;j+=32)for(let i=0;i<nx-1;i+=32){
		const w=Math.min(32,nx-1-i),h=Math.min(32,nz-1-j);
		const geo=new T.PlaneGeometry(w*step,h*step,w,h).rotateX(-Math.PI/2);
		const {position,uv}=geo.attributes;
		for(let k=0;k<position.count;k++){
			const a=k%(w+1)+i,b=Math.floor(k/(w+1))+j;
			position.setXYZ(k,west+a*step,field[b*nx+a],north+b*step);
			uv.setXY(k,a*.4,b*.4);
		}
		geo.computeVertexNormals();
		const mesh=new T.Mesh(geo,material);mesh.receiveShadow=true;scene.add(mesh);
	}
	return sample;
}
