import * as T from 'three';

let seed=1129;
export function random() {
	seed=(Math.imul(seed,1664525)+1013904223)>>>0;
	return seed/4294967296;
}
export function canvas(w:number,h:number){
	const c=document.createElement('canvas');
	c.width=w; c.height=h;
	return c.getContext('2d')!;
}
export function texture(ctx:CanvasRenderingContext2D,repeat=true){
	const tex=new T.CanvasTexture(ctx.canvas);
	tex.colorSpace=T.SRGBColorSpace;
	if(repeat) tex.wrapS=tex.wrapT=T.RepeatWrapping;
	tex.anisotropy=4;
	return tex;
}

// Tileable value noise, from broad patches of wear to individual stones.
function noise(n:number) {
	const grid=Float32Array.from({length:n*n},()=>random()-.5);
	const at=(x:number,y:number)=>grid[(y%n)*n+x%n];
	return (u:number,v:number)=>{
		const x=u*n, y=v*n, i=Math.floor(x), j=Math.floor(y);
		const a=x-i, b=y-j;
		return (at(i,j)*(1-a)+at(i+1,j)*a)*(1-b)+(at(i,j+1)*(1-a)+at(i+1,j+1)*a)*b;
	};
}
export function surface(grass:boolean) {
	const n=grass?512:1024,c=canvas(n,n),img=c.createImageData(n,n);
	const large=noise(8), medium=noise(32), fine=noise(128);
	for(let y=0;y<n;y++) for(let x=0;x<n;x++){
		const u=x/n,v=y/n;
		const grain=(random()-.5)*51+fine(u,v)*19+medium(u,v)*12;
		const k=4*(x+y*n),d=img.data;
		if(grass){
			const moss=large(u,v)*44+grain;
			d[k]=95+moss;d[k+1]=122+moss;d[k+2]=50+moss*.65;
		}else{
			const line=large(u,v)*11+medium(u,v*.15)*4;
			const rubber=15*Math.exp(-((Math.abs(u-.5)-.085)**2)/.0025);
			d[k]=88+grain+line-rubber;d[k+1]=d[k]+1;d[k+2]=d[k]+3;
		}
		d[k+3]=255;
	}
	c.putImageData(img,0,0);
	for(let i=0;i<(grass?26000:2300);i++){
		c.fillStyle=random()>.5?'#06090624':'#fbefc222';
		c.fillRect(random()*n,random()*n,1,grass?random()*5:random()*11);
	}
	if(!grass){
		for(let i=0;i<100;i++){
			c.strokeStyle='rgba(12,11,10,'+random()*.055+')';
			c.lineWidth=1+random()*8;
			const x=n*(.5+(i%2?1:-1)*(.07+random()*.045)),y=random()*n;
			c.beginPath();c.moveTo(x,y);c.lineTo(x+random()*6,y+random()*450);c.stroke();
		}
	}
	return texture(c);
}

export function pine(variant:number){
	const c=canvas(384,768);
	c.fillStyle='#443628';c.fillRect(187,90,10,678);
	const hue=99+variant*13;
	// Irregular boughs with lit tips, cut out by alpha testing on crossed planes.
	for(let i=0;i<155;i++){
		const k=1-i/156, side=i%2?1:-1;
		const x=192, y=12+546*k;
		const span=side*(12+167*k**.8)*(.46+random()*.54);
		const drop=(.035+random()*.16)*Math.abs(span)+k*45;
		const shade=14+random()*9+(1-k)*8;
		c.beginPath();c.moveTo(x,y);c.lineTo(x+span,y+drop);c.strokeStyle='#273e25';c.lineWidth=3;c.stroke();
		for(let j=0;j<52;j++){
			const a=random(), xx=x+span*a, yy=y+drop*a+random()*10;
			const size=(1.45-a)*(5+random()*14+24*k);
			c.fillStyle='hsl('+hue+', '+(22+random()*22)+'%, '+(shade+random()*12+(side<0?4:0))+'%)';
			c.beginPath();c.moveTo(xx-5,yy-5);c.lineTo(xx+side*size*.52,yy+size);c.lineTo(xx+6,yy);c.fill();
			c.fillRect(xx,yy-4,1.8,random()*14);
		}
	}
	return texture(c,false);
}

export function sign(text:string, color:string, bg:string, w=1024,h=128){
	const c=canvas(w,h);
	c.fillStyle=bg;c.fillRect(0,0,w,h);
	c.fillStyle=color;c.textAlign='center';c.textBaseline='middle';
	c.font='italic 900 '+Math.round(h*.68)+'px Arial, sans-serif';
	c.fillText(text,w/2,h*.52,w*.93);
	return texture(c,false);
}

export function sky(){
	const c=canvas(1024,512),image=c.createImageData(1024,512);
	const octaves=[8,16,32,64,128,256].map(noise);
	for(let y=0;y<512;y++) for(let x=0;x<1024;x++){
		let v=0;
		for(let i=0;i<6;i++) v+=octaves[i](x/1024,y/512)*.59**i;
		const k=4*(y*1024+x);
		image.data[k]=image.data[k+1]=image.data[k+2]=128+v*160;
		image.data[k+3]=255;
	}
	c.putImageData(image,0,0);
	const clouds=texture(c);clouds.colorSpace=T.NoColorSpace;
	const mat=new T.ShaderMaterial({
		side:T.BackSide,depthWrite:false, uniforms:{clouds:{value:clouds}},
		vertexShader:`varying vec3 ray; void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
		fragmentShader:`uniform sampler2D clouds; varying vec3 ray;
		void main(){
			vec3 d=normalize(ray);
			float h=max(0.,d.y);
			vec3 sky=mix(vec3(.79,.85,.88),vec3(.105,.32,.62),smoothstep(0.,.68,pow(h,.65)));
			float sun=max(0.,dot(d,normalize(vec3(-.82,.93,-.44))));
			float n=texture2D(clouds,d.xz/(h+.035)*.07).r;
			sky=mix(sky,mix(vec3(.62,.70,.78),vec3(1.,.98,.94),n),smoothstep(.49,.73,n)*smoothstep(.01,.19,h));
			sky+=vec3(1.,.85,.59)*(.38*pow(sun,18.)+1.5*pow(sun,350.)+4.*step(.99984,sun));
			gl_FragColor=vec4(sky,1.);
			#include <colorspace_fragment>
		}`
	});
	const dome=new T.Mesh(new T.SphereGeometry(820,36,24),mat);
	dome.renderOrder=-5;
	return dome;
}
