import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { type Car } from './race.ts';
import { type Track, clamp } from './track.ts';
import { surroundings } from './scenery.ts';
import { canvas, sky, texture } from './textures.ts';

const V=T.Vector3;
function vehicle(source:T.Group, rival:boolean){
	const root=new T.Group();
	const wheels:T.Group[]=[];
	const buckets=new Map<T.Material,T.BufferGeometry[]>();
	const scale=1.9;
	source.updateMatrixWorld(true);
	// Bake the FBX transforms and batch the static body by material.
	source.traverse(obj=>{
		if(!(obj instanceof T.Mesh))return;
		// The GLB's opaque rectangular wheel decals extend beyond the tyres.
		if(obj.material.name==='Material.015')return;
		const g:T.BufferGeometry=obj.geometry.clone().applyMatrix4(obj.matrixWorld);
		g.translate(0,.067,0).scale(scale,scale,scale);
		g.computeBoundingBox();
		const center=g.boundingBox!.getCenter(new V()),size=g.boundingBox!.getSize(new V());
		const material=obj.material as T.MeshStandardMaterial;
		if(Math.abs(center.x)>.73&&Math.abs(center.z)>1.12&&size.x<.64&&center.y<.64){
			const x=Math.sign(center.x)*.46*scale,z=(center.z>0?.74:-1.04)*scale;
			let wheel=wheels.find(w=>w.position.x===x&&w.position.z===z);
			if(!wheel){
				wheel=new T.Group();wheel.position.set(x,.407,z);root.add(wheel);wheels.push(wheel);
			}
			g.translate(-x,-.407,-z);
			wheel.add(new T.Mesh(g,material));
		}else{
			if(!buckets.has(material))buckets.set(material,[]);
			buckets.get(material)!.push(g);
		}
	});
	const stripe=new T.MeshBasicMaterial({color:rival?0xffd435:0xeb3328});
	for(const wheel of wheels){
		const ring=new T.Mesh(new T.RingGeometry(.32,.344,42),stripe);
		const side=Math.sign(wheel.position.x);
		ring.position.x=side*(wheel.position.z>0?.247:.272);
		ring.rotation.y=side*Math.PI/2;
		wheel.add(ring);
	}
	const helmet=new T.Mesh(new T.SphereGeometry(.168,16,12),new T.MeshStandardMaterial({color:rival?0xffe012:0xf3f5f3}));
	helmet.position.set(0,.824,-.036);
	const visor=new T.Mesh(new T.SphereGeometry(.172,16,6,0,Math.PI,1.08,.72),new T.MeshStandardMaterial({color:0x152239}));
	helmet.add(visor);root.add(helmet);
	for(const [original,geos] of buckets){
		const mat=original.clone() as T.MeshStandardMaterial;
		if(mat.name.startsWith('Base-Color')){
			mat.color.set(rival?0x1766ed:0xf22412);mat.roughness=.32;mat.metalness=.22;
		}
		const merged=mergeGeometries(geos);
		if(merged)root.add(new T.Mesh(merged,mat));
		else for(const g of geos)root.add(new T.Mesh(g,mat));
	}
	root.traverse(m=>{if(m instanceof T.Mesh){m.castShadow=true;m.receiveShadow=true;}});
	const c=canvas(128,256);
	c.filter='blur(9px)';c.fillStyle='#000c';c.fillRect(18,23,92,210);
	const shade=new T.Mesh(new T.PlaneGeometry(2.96,5.95),new T.MeshBasicMaterial({map:texture(c),transparent:true,depthWrite:false}));
	shade.rotation.x=-Math.PI/2;shade.position.y=.042;root.add(shade);
	const lamp=new T.Mesh(new T.BoxGeometry(.21,.14,.06),new T.MeshBasicMaterial({color:0xff1600}));
	lamp.position.set(0,.4,-2.46);root.add(lamp);
	const matrix=new T.Matrix4();
	function place(car:Car,track:Track){
		const {p,right,dir}=track.frame(car.s);
		root.position.copy(p.addScaledVector(right,car.x));
		const up=new V().crossVectors(right,dir).normalize();
		dir.addScaledVector(right,clamp(car.lateral/Math.max(12,car.v),-.22,.22)).normalize();
		matrix.makeBasis(new V().crossVectors(up,dir).normalize(),up,dir);
		root.quaternion.setFromRotationMatrix(matrix);
		for(const wheel of wheels){
			wheel.rotation.order='YXZ';
			wheel.rotation.x=car.s/.407;
			wheel.rotation.y=wheel.position.z>0?-car.steer*.2:0;
		}
		lamp.visible=car.brake;
	}
	return {root,place,helmet};
}

export async function createView(element:HTMLCanvasElement,track:Track){
	const renderer=new T.WebGLRenderer({canvas:element,antialias:false,powerPreference:'high-performance'});
	const weak=matchMedia('(pointer: coarse)').matches||renderer.capabilities.maxTextureSize<8192;
	const reduced=matchMedia('(prefers-reduced-motion: reduce)');
	const scene=new T.Scene(),camera=new T.PerspectiveCamera(56,1,.15,950);
	scene.background=new T.Color(0xd4dfe9);
	scene.fog=new T.FogExp2(0xd4dfe9,.004);
	const dome=sky();scene.add(dome);
	const sun=new T.DirectionalLight(0xffedd2,2.45);
	sun.castShadow=true;
	sun.shadow.mapSize.setScalar(weak?1024:2048);
	Object.assign(sun.shadow.camera,{left:-38,right:38,top:38,bottom:-38,near:1,far:190});
	sun.shadow.camera.updateProjectionMatrix();
	sun.shadow.bias=-.00023;sun.shadow.normalBias=.035;
	scene.add(new T.HemisphereLight(0xe2efff,0xc6b69b,1.63),sun,sun.target);
	renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
	const model=await new GLTFLoader().loadAsync('/low_poly_f1.glb');
	const player=vehicle(model.scene,false),rival=vehicle(model.scene,true);
	scene.add(player.root,rival.root);
	surroundings(scene,track);

	// Speed-dependent radial motion blur. The HUD, car and vanishing point stay sharp.
	const target=new T.WebGLRenderTarget(1,1,{samples:weak?0:2});
	const post=new T.Scene(),flat=new T.OrthographicCamera(-1,1,1,-1,0,1);
	const fx=new T.ShaderMaterial({
		uniforms:{frame:{value:target.texture},amount:{value:0}},
		vertexShader:`varying vec2 coord; void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}`,
		fragmentShader:`uniform sampler2D frame;uniform float amount;varying vec2 coord;
		void main(){
			vec2 delta=coord-vec2(.5,.55);
			float r=length(delta);
			float k=amount*smoothstep(.17,.56,r)*smoothstep(.05,.23,abs(delta.x)+max(0.,delta.y));
			vec3 col=texture2D(frame,coord).rgb;
			if(k>.0001){
				for(int i=1;i<7;i++)col+=texture2D(frame,coord-delta*k*float(i)/6.).rgb;
				col/=7.;
			}
			col*=1.-.28*smoothstep(.28,.74,r);
			gl_FragColor=vec4(col,1.);
			#include <colorspace_fragment>
		}`,
	});
	post.add(new T.Mesh(new T.PlaneGeometry(2,2),fx));
	function resize(){
		const ratio=Math.min(devicePixelRatio,weak?1.3:1.7,Math.sqrt((weak?1300000:2600000)/(innerWidth*innerHeight)));
		renderer.setPixelRatio(ratio);renderer.setSize(innerWidth,innerHeight,false);
		camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();
		target.setSize(renderer.domElement.width,renderer.domElement.height);
	}
	resize();window.addEventListener('resize',resize);
	const sunDir=new V(-.82,.93,-.44).normalize().multiplyScalar(95);
	const labelPoint=new V();
	function draw(p:Car,r:Car,menu:boolean,blur:boolean,cockpit=false){
		player.place(p,track); rival.place(r,track);
		player.helmet.visible=menu||!cockpit;
		const f=track.frame(p.s), portrait=camera.aspect<.88;
		if(menu){
			camera.fov=portrait?56:45;
			camera.position.copy(track.pos(p.s+(portrait?8.7:5.45),p.x-(portrait?4:4.6),portrait?2.3:1.55));
			camera.lookAt(track.pos(p.s+.28,p.x,.7));
			camera.setViewOffset(innerWidth,innerHeight,portrait?0:-innerWidth*.207,portrait?-innerHeight*.035:0,innerWidth,innerHeight);
		}else if(cockpit){
			camera.clearViewOffset();
			camera.fov=(portrait?93:68)+(reduced.matches?0:p.v*.09);
			const driver=new V(0,1.01,.12).applyQuaternion(player.root.quaternion);
			camera.position.copy(player.root.position).add(driver);
			const look=new V(0,-.075,1).applyQuaternion(player.root.quaternion);
			camera.lookAt(look.add(camera.position));
		}else{
			camera.clearViewOffset();
			camera.fov=(portrait?76:57)+(reduced.matches?0:p.v*.13);
			const camDist=portrait?9.4:7.9;
			const look=track.pos(p.s+Math.min(13,5+p.v*.09),p.x,.82);
			camera.position.copy(f.p).addScaledVector(f.right,p.x).addScaledVector(f.dir,-camDist);
			camera.position.y+=portrait?4.6:3.48;
			camera.lookAt(look);
		}
		camera.updateProjectionMatrix();
		dome.position.copy(camera.position);
		sun.target.position.copy(f.p).addScaledVector(f.dir,13);
		sun.position.copy(sun.target.position).add(sunDir);
		fx.uniforms.amount.value=menu||!blur||reduced.matches?0:clamp((p.v-25)/68,0,1)*.086;
		renderer.setRenderTarget(target);renderer.render(scene,camera);
		renderer.setRenderTarget(null);renderer.render(post,flat);
		labelPoint.copy(rival.root.position);labelPoint.y+=2.4;
		return labelPoint.project(camera);
	}
	return draw;
}
