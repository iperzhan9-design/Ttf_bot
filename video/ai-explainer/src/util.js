export const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
export const lerp=(a,b,k)=>a+(b-a)*k;
export const ss=(a,b,t)=>{const x=clamp((t-a)/(b-a));return x*x*(3-2*x)};
export const lin=(a,b,t)=>clamp((t-a)/(b-a));
export const outExpo=x=>x>=1?1:1-Math.pow(2,-10*clamp(x));
export const inOut=x=>{x=clamp(x);return x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2};
export const back=x=>{x=clamp(x);const c=1.5;return 1+(c+1)*Math.pow(x-1,3)+c*Math.pow(x-1,2)};
export const hash=n=>{const s=Math.sin(n*127.1+11.7)*43758.5453;return s-Math.floor(s)};
export const pulse=(t,t0,k=4)=>t<t0?0:Math.exp(-(t-t0)*k);
// non-uniform Catmull-Rom through keys [t,...values] : camera never stops dead on a key
export function track(keys,t){
  const n=keys.length; if(t<=keys[0][0])return keys[0].slice(1); if(t>=keys[n-1][0])return keys[n-1].slice(1);
  let i=0;while(t>keys[i+1][0])i++;
  const k0=keys[Math.max(0,i-1)],k1=keys[i],k2=keys[i+1],k3=keys[Math.min(n-1,i+2)],h=k2[0]-k1[0],u=(t-k1[0])/h,o=[];
  for(let j=1;j<k1.length;j++){
    const m1=i?(k2[j]-k0[j])/(k2[0]-k0[0])*h:(k2[j]-k1[j]), m2=i+2<n?(k3[j]-k1[j])/(k3[0]-k1[0])*h:(k2[j]-k1[j]);
    const u2=u*u,u3=u2*u; o.push((2*u3-3*u2+1)*k1[j]+(u3-2*u2+u)*m1+(-2*u3+3*u2)*k2[j]+(u3-u2)*m2);
  } return o;
}
