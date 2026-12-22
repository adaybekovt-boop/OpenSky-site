import * as THREE from "three";
import { brain } from "./brain";
import { DEPTH, edge, FUR, MID, OUTLINE } from "./outline";

const HASH = /* glsl */ `
vec4 hash43(vec3 p){vec4 q=fract(vec4(p.xyzx)*vec4(.1031,.1030,.0973,.1099));q+=dot(q,q.wzxy+33.33);return fract((q.xxyz+q.yzzw)*q.zywx);}
float eyeField(vec2 p){
  vec2 a=(p-vec2(.028,.116))/vec2(.088,.103), b=(p-vec2(-.154,.081))/vec2(.095,.110);
  return min(length(a),length(b));
}`;

const FUR_VERT = /* glsl */ `
in vec3 comb;
uniform float uShells,uTime,uLen,uCalm,uCore;
uniform vec3 uDrag;
out vec3 vBase; out vec3 vN; out vec3 vT; out vec3 vView; out float vH; out float vTuft;
${HASH}
void main(){
  float h=uCore>0.?.26:1.-float(gl_InstanceID)/uShells; // outermost shell first: the depth test then skips what it hides
  vec3 p=position, n=normal;
  float a=p.x,b=-p.y;
  float clump=sin(84.*a+39.*b+sin(68.*b))+sin(154.*b-31.*a+sin(67.*a))+sin(216.*a+163.*b);
  float sweep=.19*clump+.17*sin(40.*b+23.*a);
  vec2 f=normalize(vec2(a+.40,-(b+.44))+1e-4);        // groomed away from the tip
  float c=cos(sweep),s=sin(sweep);
  f=vec2(f.x*c+f.y*s,f.y*c-f.x*s);
  vec3 bend=vec3(f,0.)*.92+vec3(0.,-.22,0.)+uDrag;
  bend+=vec3(sin(uTime*1.7+p.y*9.),cos(uTime*1.3+p.x*8.),0.)*.07*uCalm;
  bend+=comb*1.9;
  bend-=n*dot(bend,n)*.85;
  float bl=min(length(bend),1.6);
  float face=smoothstep(.95,1.7,eyeField(p.xy)+step(p.z,0.)*4.);
  float len=uLen*(.34+.66*face)*(1.+.07*clump*.33);
  vec3 off=n*h*(1.-.36*min(1.,bl)*h)+bend*h*h*.62;
  vT=normalize(mat3(modelMatrix)*(n*(1.-.72*min(1.,bl)*h)+bend*h*1.24));
  vN=n; vBase=p; vH=h; vTuft=clump*.333;
  vec4 w=modelMatrix*vec4(p+off*len,1.);
  vView=cameraPosition-w.xyz;
  gl_Position=projectionMatrix*viewMatrix*w;
}`;

const FUR_FRAG = /* glsl */ `
precision highp float;
in vec3 vBase; in vec3 vN; in vec3 vT; in vec3 vView; in float vH; in float vTuft;
uniform float uDensity,uNight,uCore; uniform vec3 uSky,uKey;
out vec4 frag;
${HASH}
void main(){
  if(uCore>0.){frag=vec4(.05,.049,.056,1.);return;}
  vec3 n=normalize(vN);
  vec3 q=vBase*uDensity, cell=floor(q);
  vec4 r=hash43(cell+7.);
  vec3 d=q-cell-.5-(r.xyz-.5)*.46;
  d-=n*dot(d,n);
  float tall=mix(.5,1.,r.w)*(.93+.07*vTuft);
  float t=vH/tall;
  float rad=.60*(1.-t*t)+.05;
  float dist=length(d);
  // Seen edge-on a strand covers a pixel in slivers; past a point, treat it as covering the pixel or not at all.
  float aa=clamp(fwidth(dist)*.7,.02,.16);
  float alpha=t>1.?0.:clamp(.75+(rad-dist)/aa,0.,1.);
  if(alpha<.3) discard;
  vec3 T=normalize(vT), V=normalize(vView), L=normalize(uKey), H=normalize(L+V);
  float th=dot(T,H), tl=dot(T,L);
  float dif=sqrt(max(0.,1.-tl*tl));
  float sp=pow(sqrt(max(0.,1.-th*th)),34.);
  float facing=max(0.,dot(normalize(T+n*.6),L));
  float root=.18+.82*pow(vH,1.35);
  vec3 col=vec3(.036,.035,.041)*(.5+.9*r.x)*(.35+.9*dif*facing);
  col+=vec3(.24,.235,.25)*sp*(.25+.75*facing)*(.35+.65*r.y);
  float rim=pow(1.-abs(dot(normalize(vN),vec3(0.,0.,1.))),3.);
  col+=uSky*(.05+.20*rim)*(.35+.65*vH)*mix(.55,1.6,uNight);
  col*=root;
  col*=mix(.22,1.,smoothstep(.9,1.75,eyeField(vBase.xy)+step(vBase.z,0.)*4.));
  frag=vec4(pow(col,vec3(1./2.2)),alpha);
}`;

const EYE_VERT = /* glsl */ `
out vec3 vP; out vec3 vWN;
void main(){vP=position;vWN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;

const EYE_FRAG = /* glsl */ `
precision highp float;
in vec3 vP; in vec3 vWN;
uniform vec2 uGaze; uniform float uShut,uSmile,uSide,uSleep; uniform vec3 uSky,uKey;
out vec4 frag;
${HASH}
void main(){
  vec2 p=vP.xy; vec3 n=normalize(vWN);
  float lit=clamp(dot(n,normalize(uKey)),0.,1.);
  float wrap=clamp(dot(n,normalize(uKey))*.62+.42,0.,1.);
  vec3 col=mix(vec3(.74,.73,.745),vec3(1.,.995,.985),smoothstep(0.,.62,wrap));
  col=mix(col,sqrt(uSky),.26*pow(1.-max(0.,n.z),1.6));
  vec2 c=uGaze*vec2(.40,.38)+vec2(uSide,0.);
  vec2 d=(p-c)/vec2(.452,.474);
  float pr=length(d), aa=fwidth(pr);
  vec3 ink=vec3(.062)+.05*exp(-7.*dot(p-c-vec2(-.14,.25),p-c-vec2(-.14,.25)));
  col=mix(ink,col,smoothstep(1.-aa,1.+aa,pr));
  float s1=1.-smoothstep(.085,.120,length(p-c-vec2(.117,.218)));
  float s2=.5*(1.-smoothstep(.025,.052,length(p-c-vec2(.22,.10))));
  col=mix(col,vec3(1.),clamp(s1+s2,0.,1.));
  float bow=p.x*p.x*.32;
  float top=mix(1.25,-.62,uShut)-bow*(1.-2.*uShut);
  float bot=mix(-1.25,.02,uSmile)-bow*1.1*uSmile;
  float edge=min(top-p.y,p.y-bot);
  float e=fwidth(edge)*1.5;
  float g=hash43(vec3(floor(p.x*34.+p.y*6.),floor(p.y*7.),3.)).x;
  vec3 lid=vec3(.215,.212,.222)*(.62+.6*g)*(.62+.6*lit)+uSky*.02;
  col*=mix(.55,1.,smoothstep(0.,.22,edge));
  col=mix(lid,col,smoothstep(-e,e,edge));
  frag=vec4(col,1.);
}`;

const SHADOW_FRAG = /* glsl */ `
precision highp float; in vec2 vUv; uniform sampler2D uMap; uniform float uA; out vec4 frag;
void main(){float a=texture(uMap,vUv).r*uA; frag=vec4(0.,0.,0.02*a,a);}`;

function shell(seg: number, rings: number): THREE.InstancedBufferGeometry {
  const pos: number[] = [];
  const nor: number[] = [];
  const idx: number[] = [];
  for (let j = 0; j <= rings; j++) {
    // More rings near the rim, where the silhouette is.
    const v = j / rings;
    const phi = Math.PI * (v + 0.11 * Math.sin(4 * Math.PI * v) / Math.PI);
    const u = Math.sin(phi);
    const h = Math.cos(phi);
    for (let i = 0; i <= seg; i++) {
      const t = i / seg;
      const [ex, ey] = edge(t);
      const [ax, ay] = edge(t - 1e-3);
      const [bx, by] = edge(t + 1e-3);
      const dx = ex - MID[0];
      const dy = ey - MID[1];
      pos.push(MID[0] + dx * u, MID[1] + dy * u, DEPTH * h);
      // normal = d(phi) × d(t), pointing out
      const tx = bx - ax;
      const ty = by - ay;
      const a = [dx * h, dy * h, -DEPTH * u];
      let n = [a[1] * 0 - a[2] * ty, a[2] * tx - a[0] * 0, a[0] * ty - a[1] * tx];
      let l = Math.hypot(n[0], n[1], n[2]);
      if (u < 0.02 || l < 1e-9) { n = [0, 0, Math.sign(h)]; l = 1; }
      const flip = n[0] * dx * u + n[1] * dy * u + n[2] * h * 0.2 < 0 ? -1 : 1;
      nor.push((flip * n[0]) / l, (flip * n[1]) / l, (flip * n[2]) / l);
      if (i < seg && j < rings) {
        const k = j * (seg + 1) + i;
        idx.push(k, k + 1, k + seg + 1, k + 1, k + seg + 2, k + seg + 1);
      }
    }
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  const comb = new THREE.BufferAttribute(new Float32Array(pos.length), 3);
  comb.setUsage(THREE.DynamicDrawUsage);
  g.setAttribute("comb", comb);
  g.setIndex(idx);
  return g;
}

function shadowMap(): THREE.DataTexture {
  const S = 96;
  const a = new Float32Array(S * S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const px = (x / S - 0.5) * 1.7;
    const py = (y / S - 0.5) * 1.7;
    let c = false;
    for (let i = 0, j = OUTLINE.length - 1; i < OUTLINE.length; j = i++) {
      const [xi, yi] = OUTLINE[i];
      const [xj, yj] = OUTLINE[j];
      if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) c = !c;
    }
    a[y * S + x] = c ? 1 : 0;
  }
  for (let pass = 0; pass < 6; pass++) {
    const b = a.slice();
    const horizontal = pass % 2 === 0;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      let s = 0;
      for (let k = -5; k <= 5; k++) {
        const xx = horizontal ? x + k : x;
        const yy = horizontal ? y : y + k;
        if (xx >= 0 && yy >= 0 && xx < S && yy < S) s += b[yy * S + xx];
      }
      a[y * S + x] = s / 11;
    }
  }
  const px = new Uint8Array(S * S);
  a.forEach((v, i) => (px[i] = Math.round(v * 255)));
  const tex = new THREE.DataTexture(px, S, S, THREE.RedFormat);
  tex.minFilter = tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

export class Body {
  readonly group = new THREE.Group();
  private pivot = new THREE.Group();
  private fur: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  /** Skin under the fur: solid, so partial strand coverage never lets the page through. */
  private skin: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private big = shell(220, 44);
  private small = shell(96, 20);
  private eyes: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>[];
  private shadow: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private combed = false;
  private shells = 40;
  /** Quality ceiling, lowered when frames run long. */
  maxShells = 56;

  constructor() {
    const key = new THREE.Vector3(-0.5, 0.82, 0.62);
    this.fur = new THREE.Mesh(this.big, new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, vertexShader: FUR_VERT, fragmentShader: FUR_FRAG, side: THREE.DoubleSide, alphaToCoverage: true,
      // Coverage already softens the edge; adding alpha instead of replacing it keeps hair tips from turning grey.
      transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor, depthWrite: true,
      uniforms: { uShells: { value: 40 }, uTime: { value: 0 }, uLen: { value: FUR }, uCalm: { value: 1 }, uDrag: { value: new THREE.Vector3() }, uDensity: { value: 90 }, uCore: { value: 0 }, uNight: { value: 0 }, uSky: { value: new THREE.Color() }, uKey: { value: key } },
    }));
    this.fur.frustumCulled = false;
    this.fur.renderOrder = 3;
    const skin = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: FUR_VERT, fragmentShader: FUR_FRAG, side: THREE.DoubleSide, uniforms: { ...this.fur.material.uniforms, uCore: { value: 1 } } });
    this.skin = new THREE.Mesh(this.fur.geometry, skin);
    this.skin.frustumCulled = false;
    this.skin.renderOrder = 1;
    this.skin.onBeforeRender = () => { (this.skin.geometry as THREE.InstancedBufferGeometry).instanceCount = 1; };
    this.skin.onAfterRender = () => { (this.skin.geometry as THREE.InstancedBufferGeometry).instanceCount = this.shells; };
    const ball = new THREE.SphereGeometry(1, 40, 28);
    this.eyes = [[-0.154, 0.081, 0.086, 0.052], [0.028, 0.116, 0.08, -0.052]].map(([x, y, r, side]) => {
      const m = new THREE.Mesh(ball, new THREE.ShaderMaterial({
        glslVersion: THREE.GLSL3, vertexShader: EYE_VERT, fragmentShader: EYE_FRAG,
        uniforms: { uGaze: { value: new THREE.Vector2() }, uShut: { value: 0 }, uSmile: { value: 0 }, uSide: { value: side }, uSleep: { value: 0 }, uSky: { value: new THREE.Color() }, uKey: { value: key } },
      }));
      m.position.set(x, y, 0.193);
      m.scale.set(r, r * 1.19, r * 0.86);
      m.rotation.z = 0.2;
      m.renderOrder = 2;
      return m;
    });
    this.shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.7), new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, premultipliedAlpha: true,
      vertexShader: "out vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: SHADOW_FRAG, uniforms: { uMap: { value: shadowMap() }, uA: { value: 0.3 } },
    }));
    this.shadow.renderOrder = 0;
    this.pivot.add(this.skin, this.fur, ...this.eyes);
    this.group.add(this.shadow, this.pivot);
  }

  update(w: number, h: number, dpr: number, sky: THREE.Color, night: boolean) {
    const b = brain;
    const t = b.time;
    const breath = b.reduced ? 0 : Math.sin(t * (b.mood === "asleep" ? 1.1 : 1.9)) * 0.008;
    this.group.visible = b.ready && b.size > 4;
    this.group.position.set(b.x - w / 2, h / 2 - b.y, 0);
    this.group.rotation.z = b.rot;
    this.group.scale.setScalar(b.size);
    this.pivot.rotation.set(b.pitch, b.yaw, 0);
    this.pivot.scale.set(1 + breath + b.squash * 0.1, 1 + breath * 1.6 - b.squash * 0.16, 1);

    const px = b.size * dpr;
    const u = this.fur.material.uniforms;
    const wanted = b.size < 170 ? this.small : this.big;
    if (this.fur.geometry !== wanted) this.fur.geometry = this.skin.geometry = wanted;
    const shells = Math.round(Math.max(14, Math.min(this.maxShells, px * FUR * 0.95)));
    wanted.instanceCount = this.shells = shells;
    u.uShells.value = shells;
    u.uTime.value = t;
    u.uCalm.value = b.reduced ? 0 : 1;
    // Strands a few pixels wide; stepped, so they do not crawl while the size changes.
    u.uDensity.value = Math.min(170, Math.max(15, 15 * Math.pow(2, Math.round(Math.log2(px / (2.2 + dpr) / 15) * 2) / 2)));
    const c = Math.cos(-b.rot);
    const s = Math.sin(-b.rot);
    const k = 1 / 1500;
    const dx = Math.max(-1.3, Math.min(1.3, -b.vx * k));
    const dy = Math.max(-1.3, Math.min(1.3, b.vy * k));
    u.uDrag.value.set(dx * c - dy * s, dx * s + dy * c, 0);
    u.uSky.value.copy(sky);
    u.uNight.value = night ? 1 : 0;
    for (const e of this.eyes) {
      const m = e.material.uniforms;
      m.uGaze.value.set(b.gx, b.gy);
      m.uShut.value = b.shut;
      m.uSmile.value = b.smile;
      m.uSky.value.copy(sky);
    }
    this.shadow.position.set(0.03 + b.lift * 0.05, -0.05 - b.lift * 0.12, -0.3);
    this.shadow.material.uniforms.uA.value = (night ? 0.5 : 0.34) - b.lift * 0.14;
    this.stroke(wanted);
  }

  /** Fur stays where a hand pushed it and stands back up over a second or two. */
  private stroke(g: THREE.InstancedBufferGeometry) {
    const p = brain.ptr;
    const speed = Math.hypot(p.vx, p.vy);
    const on = brain.over && speed > 40;
    if (!on && !this.combed) return;
    const pos = g.getAttribute("position").array as Float32Array;
    const attr = g.getAttribute("comb") as THREE.BufferAttribute;
    const c = attr.array as Float32Array;
    const [lx, ly] = brain.toLocal(p.x, p.y);
    const cs = Math.cos(brain.rot);
    const sn = Math.sin(brain.rot);
    const m = Math.min(1, speed / 700) / (speed || 1);
    const vx = (p.vx * cs - p.vy * sn) * m;
    const vy = (-p.vx * sn - p.vy * cs) * m;
    let live = false;
    for (let i = 0; i < c.length; i += 3) {
      c[i] *= 0.972;
      c[i + 1] *= 0.972;
      if (on && pos[i + 2] > -0.03) {
        const dx = pos[i] - lx;
        const dy = pos[i + 1] - ly;
        const f = Math.exp(-(dx * dx + dy * dy) / 0.0085);
        if (f > 0.02) {
          c[i] += (vx * 1.25 - c[i]) * f * 0.5;
          c[i + 1] += (vy * 1.25 - c[i + 1]) * f * 0.5;
        }
      }
      if (Math.abs(c[i]) + Math.abs(c[i + 1]) > 0.004) live = true;
      else c[i] = c[i + 1] = 0;
    }
    this.combed = live;
    attr.needsUpdate = true;
  }

  dispose() {
    this.big.dispose();
    this.small.dispose();
    this.fur.material.dispose();
    this.skin.material.dispose();
    this.eyes[0].geometry.dispose();
    this.eyes.forEach((e) => e.material.dispose());
    this.shadow.geometry.dispose();
    this.shadow.material.uniforms.uMap.value.dispose();
    this.shadow.material.dispose();
  }
}
