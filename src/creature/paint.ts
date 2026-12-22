// The cursor, painted on one flat square. The coat is a picture (public/fur.webp, 1.28 units across, eyes left out);
// the shader bends it like fur, turns it like a body and puts live eyes on it.
import { brain } from "./brain";
import { DEPTH, FUR, OUTLINE } from "./outline";

/** Side of the square it needs, in units of its own size: the body, blown hair and the shadow. */
export const SIDE = 1.56;
const COAT = 1.28;
const PATCH = 1.7; // side of the blurred outline
const GRID = 28; // cells of combed fur along a side

const VERT = `#version 300 es
void main(){gl_Position=vec4(vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.,0.,1.);}`;

const FRAG = `#version 300 es
precision highp float;
uniform sampler2D uCoat,uBlur,uComb;
uniform vec2 uMid,uTurn,uScale,uDrag,uGaze; uniform vec3 uSky,uShade;
uniform float uUnit,uRot,uTime,uCalm,uNight,uShut,uSmile;
out vec4 frag;
const vec3 KEY=vec3(-.437,.716,.542);
float hash(vec2 p){vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float soft(vec2 p){return texture(uBlur,p/${PATCH}+.5).r;}
float bulk(float m){float k=clamp((m-.38)/.62,0.,1.);return sqrt(k*(2.-k));}
// The level of detail is known, and asking the card to guess it leaves specks along the edges.
vec4 coat(vec2 p){return textureLod(uCoat,vec2(.5+p.x/${COAT},.5-p.y/${COAT}),max(0.,log2(${(1024 / COAT).toFixed(1)}/uUnit)-.5));}
vec3 body(vec3 p){vec3 a=vec3(p.x*cos(uTurn.x)+p.z*sin(uTurn.x),p.y,p.z*cos(uTurn.x)-p.x*sin(uTurn.x));return vec3(a.x,a.y*cos(uTurn.y)-a.z*sin(uTurn.y),a.z);}
vec4 over(vec4 a,vec4 b){return a+b*(1.-a.a);}
vec4 eye(vec2 q,vec3 at,float r,float side){
  vec2 d=(q-body(at*vec3(uScale,1.)).xy)/uScale;
  d=vec2(d.x*.98007+d.y*.19867,d.y*.98007-d.x*.19867)/vec2(r,r*1.19);
  float px=1./(uUnit*r), l=length(d), rim=1.-smoothstep(1.-px*1.5,1.,l);
  if(rim<=0.) return vec4(0.);
  vec3 n=vec3(d,sqrt(max(0.,1.-l*l)));
  vec2 p=vec2(n.x*cos(uTurn.x)-n.z*sin(uTurn.x),n.y*cos(uTurn.y)+n.z*sin(uTurn.y));
  float lit=max(0.,dot(n,KEY)), wrap=clamp(dot(n,KEY)*.62+.42,0.,1.);
  vec3 col=mix(vec3(.74,.73,.745),vec3(1.,.995,.985),smoothstep(0.,.62,wrap));
  col=mix(col,sqrt(uSky),.26*pow(1.-n.z,1.6));
  vec2 c=uGaze*vec2(.40,.38)+vec2(side,0.), e=p-c;
  float pr=length(e/vec2(.452,.474)), aa=px*2.2;
  col=mix(vec3(.062)+.05*exp(-7.*dot(e-vec2(-.14,.25),e-vec2(-.14,.25))),col,smoothstep(1.-aa,1.+aa,pr));
  col=mix(col,vec3(1.),clamp(1.-smoothstep(.085,.120,length(e-vec2(.117,.218)))+.5*(1.-smoothstep(.025,.052,length(e-vec2(.22,.10)))),0.,1.));
  float bow=p.x*p.x*.32, top=mix(1.25,-.62,uShut)-bow*(1.-2.*uShut), bot=mix(-1.25,.02,uSmile)-bow*1.1*uSmile;
  float edge=min(top-p.y,p.y-bot), w=px*1.5;
  vec3 lid=vec3(.215,.212,.222)*(.62+.6*hash(floor(vec2(p.x*34.+p.y*6.,p.y*7.))))*(.62+.6*lit)+uSky*.02;
  col*=mix(.55,1.,smoothstep(0.,.22,edge));
  col=mix(lid,col,smoothstep(-w,w,edge));
  return vec4(col,1.)*rim;
}
void main(){
  vec2 s=(gl_FragCoord.xy-uMid)/uUnit;
  float c=cos(uRot), n=sin(uRot);
  vec2 q=vec2(s.x*c+s.y*n,s.y*c-s.x*n);
  // Most of the square is empty: neither body nor shadow.
  if(soft(q)+soft(q-uShade.xy)<.004){frag=vec4(0.);return;}
  float far=max(abs(s.x),abs(s.y))/${SIDE / 2};
  frag=vec4(0.,0.,0.,soft(q-uShade.xy)*uShade.z*(1.-smoothstep(.86,1.,far)));

  // From the screen back to the flat coat, through the thickness of the body.
  vec2 p=q;
  for(int i=0;i<2;i++){
    float z=${(DEPTH * 0.85).toFixed(3)}*smoothstep(.3,1.,soft(p/uScale)); // gentle at the rim, or a fast turn folds it over itself
    float x=(q.x-z*sin(uTurn.x))/cos(uTurn.x);
    p=vec2(x,(q.y+(z*cos(uTurn.x)-x*sin(uTurn.x))*sin(uTurn.y))/cos(uTurn.y));
  }
  p/=uScale;
  float m=soft(p);
  if(m>.012){
    vec2 comb=(texture(uComb,p/${COAT}+.5).rg*255.-128.)/96.;
    vec2 lean=uDrag+comb*1.7+vec2(sin(uTime*1.7+p.y*9.),cos(uTime*1.3+p.x*8.))*.085*uCalm;
    lean*=min(1.,1.5/(length(lean)+1e-4));
    float near=min(length((p-vec2(.028,.116))/vec2(.088,.103)),length((p-vec2(-.154,.081))/vec2(.095,.110)));
    lean*=mix(.25,1.,smoothstep(1.,1.8,near))*${(FUR * 0.62).toFixed(4)};
    // Every lock gives way by its own amount, so a moving edge frays.
    vec2 g=p*62.; vec2 f=fract(g); f=f*f*(3.-2.*f); vec2 i=floor(g);
    float lock=mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
    vec2 o=lean*(.45+.75*lock);
    vec4 fur=coat(p-o);
    // Brushed hair lies along the stroke.
    float lay=smoothstep(.006,.045,length(lean));
    if(lay>0.) fur=mix(fur,(fur+coat(p-o*.72)+coat(p-o*1.3)+coat(p-o*.45))*.25,lay*.8);
    float k=bulk(m), rim=pow(1.-k,2.);
    vec3 col=fur.rgb/max(fur.a,1e-3);
    float lum=dot(col,vec3(.34));
    col=pow(col,vec3(2.6))*2.35+uSky*(.045+.15*rim)*(.1+1.9*lum)*mix(.55,1.6,uNight);
    frag=over(vec4(pow(max(col,0.),vec3(1./2.2)),1.)*fur.a,frag);
  }
  frag=over(eye(q,vec3(-.154,.081,.193),.092,.052),frag);
  frag=over(eye(q,vec3(.028,.116,.193),.086,-.052),frag);
}`;

/** The outline, blurred: it is the shadow, and it says how thick the body is. */
export function blurred(): Uint8Array {
  const S = 96;
  const a = new Float32Array(S * S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const px = ((x + 0.5) / S - 0.5) * PATCH;
    const py = ((y + 0.5) / S - 0.5) * PATCH;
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
    const flat = pass % 2 === 0;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      let s = 0;
      for (let k = -5; k <= 5; k++) {
        const xx = flat ? x + k : x;
        const yy = flat ? y : y + k;
        if (xx >= 0 && yy >= 0 && xx < S && yy < S) s += b[yy * S + xx];
      }
      a[y * S + x] = s / 11;
    }
  }
  return Uint8Array.from(a, (v) => Math.round(v * 255));
}

export type Look = { sky: [number, number, number]; night: boolean };

export class Painter {
  private at: Record<string, WebGLUniformLocation | null> = {};
  private comb = new Float32Array(GRID * GRID * 2);
  private packed = new Uint8Array(GRID * GRID * 2).fill(128);
  private combed = false;
  private combTex: WebGLTexture | null = null;

  constructor(private gl: WebGL2RenderingContext, coat: TexImageSource) {
    const program = gl.createProgram();
    for (const [kind, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) {
      const s = gl.createShader(kind)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      gl.attachShader(program, s);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? "shader");
    gl.useProgram(program);
    for (let i = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) { const { name } = gl.getActiveUniform(program, i)!; this.at[name] = gl.getUniformLocation(program, name); }
    const tex = (unit: number, name: string, fill: () => void, min: number) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      fill();
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, min], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      gl.uniform1i(this.at[name], unit);
      return t;
    };
    tex(0, "uCoat", () => {
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, coat);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.generateMipmap(gl.TEXTURE_2D);
    }, gl.LINEAR_MIPMAP_LINEAR);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    tex(1, "uBlur", () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 96, 96, 0, gl.RED, gl.UNSIGNED_BYTE, blurred()), gl.LINEAR);
    this.combTex = tex(2, "uComb", () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8, GRID, GRID, 0, gl.RG, gl.UNSIGNED_BYTE, this.packed), gl.LINEAR);
    gl.disable(gl.BLEND);
  }

  /** Paints into the lower left `px` × `px` corner, the body's middle at (mx, my), `unit` pixels to a unit. */
  draw(px: number, mx: number, my: number, unit: number, { sky, night }: Look) {
    const { gl, at } = this;
    const b = brain;
    const breath = b.reduced ? 0 : Math.sin(b.time * (b.mood === "asleep" ? 1.1 : 1.9)) * 0.008;
    this.stroke();
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.disable(gl.SCISSOR_TEST);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(0, 0, px, px);
    const cap = (v: number) => Math.max(-1.3, Math.min(1.3, v / 1500));
    const c = Math.cos(b.rot);
    const s = Math.sin(b.rot);
    const dx = cap(-b.vx);
    const dy = cap(b.vy);
    gl.uniform2f(at.uMid, mx, my);
    gl.uniform1f(at.uUnit, unit);
    gl.uniform1f(at.uRot, b.rot);
    gl.uniform2f(at.uTurn, b.yaw, b.pitch);
    gl.uniform2f(at.uScale, 1 + breath + b.squash * 0.1, 1 + breath * 1.6 - b.squash * 0.16);
    gl.uniform2f(at.uDrag, dx * c + dy * s, dy * c - dx * s);
    gl.uniform1f(at.uTime, b.time);
    gl.uniform1f(at.uCalm, b.reduced ? 0 : 1);
    gl.uniform3fv(at.uSky, sky);
    gl.uniform1f(at.uNight, night ? 1 : 0);
    gl.uniform2f(at.uGaze, b.gx, b.gy);
    gl.uniform1f(at.uShut, b.shut);
    gl.uniform1f(at.uSmile, b.smile);
    gl.uniform3f(at.uShade, 0.03 + b.lift * 0.05, -0.05 - b.lift * 0.12, (night ? 0.5 : 0.34) - b.lift * 0.14);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  /** Fur stays where a hand pushed it and stands back up over a second or two. */
  private stroke() {
    const p = brain.ptr;
    const speed = Math.hypot(p.vx, p.vy);
    const on = brain.over && speed > 40;
    if (!on && !this.combed) return;
    const [lx, ly] = brain.toLocal(p.x, p.y);
    const cs = Math.cos(brain.rot);
    const sn = Math.sin(brain.rot);
    const m = Math.min(1, speed / 700) / (speed || 1);
    const vx = (p.vx * cs - p.vy * sn) * m;
    const vy = (-p.vx * sn - p.vy * cs) * m;
    const c = this.comb;
    let live = false;
    for (let i = 0; i < c.length; i += 2) {
      c[i] *= 0.972;
      c[i + 1] *= 0.972;
      if (on) {
        const dx = (((i / 2) % GRID) + 0.5) / GRID * COAT - COAT / 2 - lx;
        const dy = (Math.floor(i / 2 / GRID) + 0.5) / GRID * COAT - COAT / 2 - ly;
        const f = Math.exp(-(dx * dx + dy * dy) / 0.0085);
        if (f > 0.02) {
          c[i] += (vx * 1.25 - c[i]) * f * 0.5;
          c[i + 1] += (vy * 1.25 - c[i + 1]) * f * 0.5;
        }
      }
      if (Math.abs(c[i]) + Math.abs(c[i + 1]) > 0.004) live = true;
      else c[i] = c[i + 1] = 0;
      this.packed[i] = Math.max(0, Math.min(255, Math.round(128 + c[i] * 96)));
      this.packed[i + 1] = Math.max(0, Math.min(255, Math.round(128 + c[i + 1] * 96)));
    }
    this.combed = live;
    const { gl } = this;
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, this.combTex);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, GRID, GRID, gl.RG, gl.UNSIGNED_BYTE, this.packed);
  }
}
