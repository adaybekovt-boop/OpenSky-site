// The wallpaper. Everything is a formula: the lie of the land, the blades on it, the clouds and what they shade.
/** The lie of the land, in metres. `land.ts` has the same formula, to know what a pointer is over. */
const HILLS = `
float bump(vec2 p,vec2 c,vec2 r){vec2 d=(p-c)/r;return exp(-dot(d,d));}
float hill(vec2 p){
  return 15.5*bump(p,vec2(74.,86.),vec2(50.,46.))+5.2*bump(p,vec2(-52.,74.),vec2(38.,30.))+4.4*bump(p,vec2(6.,150.),vec2(80.,34.))
    +.42*sin(p.x*.11+.6)*sin(p.y*.09)*smoothstep(4.,30.,p.y);
}`;

const HEAD = `#version 300 es
precision highp float;
precision highp sampler2D;
uniform sampler2D uNoise,uField;
uniform vec4 uTouch[8];
uniform vec4 uView; // focal length x, y, sine and cosine of the pitch
uniform vec3 uEye,uSunDir;
uniform vec3 uZen,uHor,uSun,uAmb,uLit,uDeep,uPage;
uniform float uTime,uNight,uGust;
${HILLS}
vec4 see(vec3 w){vec3 r=w-uEye;float z=r.z*uView.w+r.y*uView.z,y=r.y*uView.w-r.z*uView.z;return vec4(r.x*uView.x,y*uView.y,(z*400.-400.)/399.,z);}
float shade(vec2 p){return smoothstep(.50,.62,texture(uNoise,p*.0046+vec2(uTime*.0021,-.0006*uTime)+.13).r);}
float gust(vec2 p){return textureLod(uNoise,p*vec2(.013,.02)+vec2(-uTime*.030,uTime*.006),0.).r;}
vec3 haze(vec3 c,float far){return mix(c,mix(uHor,uLit,.25),1.-exp(-max(0.,far-20.)*.0021));}
vec3 turf(vec2 p,vec3 n,float far,float tone){
  float patch_=texture(uNoise,p*.021).r, near=exp(-far*.03);
  float lit=clamp(dot(n,uSunDir)*1.15+.12,0.,1.);
  float g=smoothstep(.46,.66,gust(p));
  float k=lit*(1.-.86*shade(p))*(.72+.5*(patch_-.5)+.26*g*(.4+uGust))+tone;
  vec3 c=mix(uDeep,uLit,clamp(k,0.,1.15));
  return haze(c*(uAmb+uSun*(.35+.65*lit)),far);
}
`;

export const GROUND_V = `${HEAD}
out vec3 vPos;out vec3 vN;
void main(){
  vec2 g=vec2(gl_VertexID%121,gl_VertexID/121)/vec2(120.,89.);
  float z=2.4*pow(110.,g.y);
  vec2 p=vec2((g.x*2.-1.)*(z*1.12/uView.x+5.)+uEye.x,z);
  float h=hill(p);
  vN=normalize(vec3(hill(p-vec2(.4,0.))-hill(p+vec2(.4,0.)),.8,hill(p-vec2(0.,.4))-hill(p+vec2(0.,.4))));
  vPos=vec3(p.x,h,p.y);
  gl_Position=see(vPos);
}`;
export const GROUND_F = `${HEAD}
in vec3 vPos;in vec3 vN;out vec4 frag;
void main(){
  float far=length(vPos-uEye);
  vec2 p=vPos.xz;
  float a=texture(uNoise,p*vec2(.34,.17)).b, b=texture(uNoise,p*vec2(1.7,.55)).a;
  float tone=(a-.5)*.42*exp(-far*.02)+(b-.5)*.5*exp(-far*.045);
  frag=vec4(turf(p,normalize(vN),far,tone-.10*exp(-far*.05)),1.);
}`;

export const BLADE_V = `${HEAD}
uniform float uCount;
out vec3 vC;
uvec3 mixed(uvec3 v){v=v*1664525u+1013904223u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;v^=v>>16u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;return v;}
void main(){
  float id=float(gl_InstanceID);
  uvec3 r3=mixed(uvec3(gl_InstanceID,7,113));
  float a=float(r3.x&65535u)/65535.,b=float(r3.y&65535u)/65535.,c=float(r3.z&65535u)/65535.,d=float(r3.x>>16u)/65535.;
  // Back to front, so nothing has to be sorted.
  float k=1.-(id+a)/uCount, z=3.*pow(26.,pow(k,.82));
  vec2 p=vec2((b*2.-1.)*(z*1.08/uView.x+1.)+uEye.x,z);
  float far=length(p-uEye.xz), y=float(gl_VertexID/2)*.5;
  float side=gl_VertexID==4?0.:(float(gl_VertexID%2)*2.-1.);
  float tall=(.085+.12*c*c+.09*textureLod(uNoise,p*.05,0.).r)*(1.+.010*far)*(1.-smoothstep(48.,80.,far)*.8);
  float g=gust(p);
  vec2 lean=vec2((a-.5)*.75+.16,(d-.5)*.45);
  lean.x-=(.12+1.15*smoothstep(.40,.72,g))*uGust+.09*sin(uTime*(2.1+c)+p.x*1.7+d*6.);
  float flat_=0.;
  for(int i=0;i<8;i++){vec2 q=p-uTouch[i].xy;q.y*=.55;float r=length(q)/uTouch[i].z,f=uTouch[i].w*exp(-r*r*1.6);lean+=normalize(q+1e-3)*f*1.9*vec2(1.,.5);flat_+=f;}
  tall*=1.-.42*min(1.,flat_);
  float bend=dot(lean,lean);
  vec3 w=vec3(p.x,hill(p),p.y);
  w.xz+=lean*y*y*tall;
  w.y+=tall*y*(1.-.30*min(1.6,bend)*y);
  w.x+=side*(.0062+.00155*far)*(1.-y*.62)*(.8+.5*d);
  gl_Position=see(w);
  vec3 n=normalize(vec3(hill(p-vec2(.4,0.))-hill(p+vec2(.4,0.)),.8,hill(p-vec2(0.,.4))-hill(p+vec2(0.,.4))));
  float glow=(mix(-.30,.26,y)+(c-.5)*.34)*(1.-smoothstep(12.,75.,far)*.85);
  vC=turf(p,n,far,glow)*mix(vec3(.86,.92,.8),vec3(1.12,1.07,.86),y*c);
}`;
export const BLADE_F = `#version 300 es
precision mediump float;in vec3 vC;out vec4 frag;void main(){frag=vec4(vC,1.);}`;

/** Flowers: a stalk and a face, both on one little square. */
export const FLOWER_V = `${HEAD}
layout(location=0) in vec4 aAt; // x, z, when it was planted, which kind
out vec2 vUv;out float vKind;out vec3 vL;
void main(){
  vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1);
  float grow=clamp((uTime-aAt.z)*2.6,0.,1.);grow=1.-pow(1.-grow,3.)*cos(grow*9.);
  float far=length(aAt.xy-uEye.xz), big=(.30+.05*sin(aAt.x*9.))*grow*(aAt.w<.5?1.:.82);
  vec3 w=vec3(aAt.x,hill(aAt.xy),aAt.y);
  float sway=(gust(aAt.xy)-.45)*-.32*uGust+.02*sin(uTime*2.3+aAt.x*5.);
  for(int i=0;i<8;i++){vec2 q=aAt.xy-uTouch[i].xy;q.y*=.55;float r=length(q)/uTouch[i].z;sway+=sign(q.x+1e-3)*uTouch[i].w*exp(-r*r*1.6)*.35;}
  w.x+=(c.x-.5)*big+sway*c.y*c.y;w.y+=c.y*big*1.45;
  gl_Position=see(w);gl_Position.z-=.0006*gl_Position.w;
  vUv=c;vKind=aAt.w;vL=(uAmb+uSun)*mix(1.,.80,shade(aAt.xy));
}`;
export const FLOWER_F = `${HEAD}
in vec2 vUv;in float vKind;in vec3 vL;out vec4 frag;
void main(){
  vec2 q=(vUv-vec2(.5,.70))*vec2(1.,1.45)*2.;q.y*=1.55;
  float r=length(q),a=atan(q.y,q.x),px=fwidth(r)*1.2;
  float petal=vKind<.5?.50+.30*pow(abs(cos(a*5.5)),.55):.44+.10*abs(cos(a*2.5));
  float face=1.-smoothstep(petal-px,petal+px,r), eye=1.-smoothstep(.2-px,.2+px,r);
  float stalk=(1.-smoothstep(.02,.035,abs(vUv.x-.5)))*step(vUv.y,.66);
  vec3 c=mix(vKind<.5?vec3(1.,1.,.98):vec3(1.,.90,.10),vKind<.5?vec3(1.,.76,.08):vec3(.96,.72,.04),eye)*(.80+.2*smoothstep(.1,.6,r)+.1*q.y);
  float al=max(face,stalk);if(al<.02)discard;
  frag=vec4(mix(uDeep*1.5,c,face)*vL,1.)*al;
}`;

export const SKY_V = `#version 300 es
out vec2 uv;void main(){uv=vec2(gl_VertexID&1,gl_VertexID>>1)*2.;gl_Position=vec4(uv*2.-1.,.99999,1.);}`;
export const SKY_F = `${HEAD}
uniform vec2 uRatio; // width over height, and how far the clouds have drifted
uniform float uLoop; // after how many heights the row of clouds starts again
uniform float uLevel; // where the land meets the sky, 0 at the bottom
uniform vec3 uMoon;
in vec2 uv;out vec4 frag;
float hash(vec2 p){vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
// How thick the cloud is here: where it belongs, eaten into by puffs of four sizes.
float mass(vec2 p){return texture(uField,vec2((p.x*uRatio.x-uRatio.y)/uLoop,p.y)).r;}
float body(vec2 p,float m){
  vec2 q=p*vec2(uRatio.x,1.)-vec2(uRatio.y,0.), roll=vec2(uTime*.0011,-uTime*.0016);
  float puff=textureLod(uNoise,q*.50,0.).g*.40+textureLod(uNoise,q*1.15+roll,0.).g*.33+textureLod(uNoise,q*2.9-roll*1.7,0.).g*.18+textureLod(uNoise,q*7.1+roll*2.4,0.).g*.09;
  return min(m*1.36-(.80-puff)*2.35,m*2.6);
}
void main(){
  float up=clamp((uv.y-uLevel)/(1.-uLevel),0.,1.);
  vec3 c=mix(uHor,uZen,pow(up,.62));
  c=mix(c,vec3(1.),.18*(1.-uNight)*exp(-up*9.));
  if(uNight>.01){
    vec2 g=uv*vec2(uRatio.x,1.)*46.,i=floor(g),f=fract(g)-.5;float h=hash(i);
    f-=(vec2(hash(i+3.),hash(i+5.))-.5)*.6;
    c+=uNight*step(.80,h)*smoothstep(.10,.0,length(f))*(.35+.65*h)*(.7+.3*sin(uTime*(1.+h*3.)+h*40.))*smoothstep(0.,.3,up);
    float m=length((uv-uMoon.xy)*vec2(uRatio.x,1.))/uMoon.z;
    float mare=texture(uNoise,(uv-uMoon.xy)*1.6+.3).r;
    c=mix(c,vec3(.98,.96,.90)*(.62+.52*mare),uNight*(1.-smoothstep(.96,1.,m)));
    c+=uNight*vec3(.30,.33,.48)*exp(-max(0.,m-1.)*1.7)*.55;
  }
  // far away, a flat row of small ones
  float band=exp(-pow((up-.045)/.030,2.));
  if(band>.02){float s=textureLod(uNoise,vec2(uv.x*uRatio.x*.9-uRatio.y*.5,up*4.2),0.).g*textureLod(uNoise,vec2(uv.x*uRatio.x*.23+.2,.3),0.).r;c=mix(c,mix(uHor,vec3(1.),.75)*(uAmb+uSun),smoothstep(.30,.40,s*band*1.25)*.85);}
  float m=mass(uv);
  if(m>.012){
    float d=body(uv,m), cover=smoothstep(.0,.30,d);
    if(cover>.0){
      // Every puff is lit like a ball: brighter where it thins out towards the sun, in two sizes.
      vec2 l=vec2(-.40/uRatio.x,.86);
      float fine=body(uv+l*.008,m)-body(uv-l*.008,m), wide=body(uv+l*.030,mass(uv+l*.030))-body(uv-l*.030,mass(uv-l*.030));
      float under=mass(uv+l*.13)-mass(uv-l*.10); // and the heap as a whole has a top and a bottom
      float k=.60-fine*.62-wide*.40-under*.42;
      k=mix(clamp(.95-under*.9,.25,1.),k,smoothstep(.02,.5,d));
      vec3 dim=mix(mix(uHor,uZen,.25),vec3(.62,.66,.72),.55*(1.-uNight))*.80+.06*(1.-uNight);
      c=mix(c,mix(dim*(uAmb+uSun),(uAmb+uSun)*1.03,smoothstep(.02,1.02,k)),cover);
    }
  }
  c+=(hash(gl_FragCoord.xy)-.5)/255.;
  frag=vec4(c,1.);
}`;

/** Where the wallpaper meets the white page there is a cloud, so there is no edge. */
export const BANK_V = `#version 300 es
uniform vec3 uBank;out vec2 uv;out float vy;void main(){vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1);uv=c;vy=c.y;float y=uBank.y>0.?1.-c.y*uBank.x:c.y*uBank.x;gl_Position=vec4(c.x*2.-1.,y*2.-1.,0.,1.);}`;
export const BANK_F = `${HEAD}
uniform vec2 uRatio;uniform vec3 uBank; // height, side, how much of it is solid
in vec2 uv;in float vy;out vec4 frag;
void main(){
  vec2 q=vec2(uv.x*uRatio.x,vy*uBank.x)*.62;
  float a=textureLod(uNoise,q*.85+vec2(uTime*.0022,0.),0.).g*.62+textureLod(uNoise,q*2.3-vec2(uTime*.0030,0.),0.).g*.38;
  float roll=textureLod(uNoise,vec2(uv.x*uRatio.x*.11+uTime*.0008,.4),0.).r;
  float h=(vy*uBank.x-uBank.z)/(uBank.x-uBank.z), v=1.-h*1.15-(roll-.5)*.7*smoothstep(0.,.3,h)-(1.-a)*.9;
  if(h<=0.) v=1.;
  frag=vec4(mix(mix(uPage,uHor,.30),uPage,smoothstep(.0,.55,v)),1.)*max(smoothstep(.0,.20,v),1.-smoothstep(.0,.12,h));
}`;
