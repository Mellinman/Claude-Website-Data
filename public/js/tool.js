// Helpers for the calculator pages. Load with <script src="/js/tool.js"></script> just before the page's own script.
// These are globals, so a page that loads this file must not declare its own $, esc, num, numFrac, frac, sig, load or save.

// Element by id.
const $=id=>document.getElementById(id);
// Escape text before putting it in innerHTML.
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
// Typed text -> number, or null if empty or not a number. Commas are allowed.
const num=v=>{const t=String(v??'').trim().replace(/,/g,'');if(t===''||isNaN(+t))return null;return +t};
// Like num, but also reads inch fractions: "3/8", "1 1/2".
const numFrac=v=>{let t=String(v??'').trim().replace(/,/g,'');if(t==='')return null;const m=t.match(/^(-?\d+)?\s*(?:(\d+)\/(\d+))?$/);if(m&&(m[2]||m[1])&&!/\./.test(t)&&m[2]){return (+(m[1]||0))+(+m[2])/(+m[3])}if(isNaN(+t))return null;return +t};
// Decimal inches -> nearest fraction as text: 0.375 -> 3/8.
const frac=(x,den=64)=>{const w=Math.floor(x+1e-9),f=Math.round((x-w)*den);if(f===0)return String(w);let n=f,d=den;while(n%2===0){n/=2;d/=2}if(n===d)return String(w+1);return (w?w+'-':'')+n+'/'+d};
// Number -> text with n significant figures.
const sig=(x,n=4)=>{if(x==null||!isFinite(x))return '—';if(x===0)return '0';const a=Math.abs(x);if(a>=1e6||a<1e-3)return x.toExponential(n-1).replace('e+','e');return (+x.toPrecision(n)).toLocaleString('en-US',{maximumFractionDigits:8})};
// Read and write this browser's localStorage. Keys are "<page>.v1".
const load=k=>{try{return JSON.parse(localStorage.getItem(k)||'null')}catch(e){return null}};
const save=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
