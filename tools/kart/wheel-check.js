/* Tests the steering wheel support on made-up USB devices: node tools/kart/wheel-check.js [folder for pictures]   (needs Playwright with Chromium)
   A wheel, and pedals on their own cable that read 0 until first touched, as real ones do in Chrome. A fake Logitech device records the force feedback commands. */
const path=require('path'),{chromium}=require('playwright'),out=process.argv[2];
const LIB=path.join(__dirname,'../../public/kart-media/three-0.160.0.min.js');
let bad=0;const ok=(n,c,x='')=>{console.log((c?'ok   ':'FAIL ')+n,x);if(!c)bad++};
(async()=>{
 const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
 const q=await b.newPage({viewport:{width:1280,height:760}});q.on('pageerror',e=>ok('no page errors',false,e.message));
 await q.route('**/three.min.js',r=>r.fulfill({path:LIB,contentType:'text/javascript'}));await q.route('**fonts.g**',r=>r.abort());
 await q.addInitScript(()=>{
  const btn=n=>Array.from({length:n},()=>({value:0,pressed:false}));
  window.wheel={id:'G29 Driving Force Racing Wheel (Vendor: 046d Product: c24f)',index:0,connected:true,mapping:'',axes:[0,0,0,0,0,0,0,0,0,3.28],buttons:btn(24)};
  window.peds={id:'Pedals (Vendor: 30b7 Product: 1001)',index:1,connected:true,mapping:'',axes:[0,0,0],buttons:[]};
  window.plugged=[];navigator.getGamepads=()=>plugged;
  window.sent=[];const d={vendorId:0x46d,productId:0xc24f,opened:false,collections:[{outputReports:[{reportId:0,items:[{reportSize:8,reportCount:7}]}]}],open(){this.opened=true;return Promise.resolve()},close(){this.opened=false;return Promise.resolve()},sendReport(r,a){sent.push([...a]);return Promise.resolve()}};
  Object.defineProperty(navigator,'hid',{value:{requestDevice:async()=>[d],getDevices:async()=>[],addEventListener(){}}});
 });
 await q.goto('file://'+path.join(__dirname,'index.html'));await q.waitForFunction("window.__k&&!document.getElementById('go').disabled",null,{timeout:90000});
 await q.evaluate(()=>{__k.man(true);__k.useTrack(2);window.usb=()=>new Promise(r=>{const c=new MessageChannel();c.port1.onmessage=r;c.port2.postMessage(0)});window.poll=(s=.05)=>{for(let t=0;t<s;t+=1/60)__k.wheelPoll(1/60)}});
 const txt=i=>q.textContent('#'+i);
 await q.click('#whl');await q.evaluate(()=>poll());ok('asks to plug in',/No wheel found/.test(await txt('wStat')));
 await q.evaluate(()=>{plugged=[wheel,peds];poll()});ok('sees both devices',/G29.*Pedals/.test(await txt('wStat')),await txt('wStat'));
 if(out)await q.screenshot({path:out+'/wheel-found.png'});
 await q.click('#wGo');
 await q.evaluate(()=>{poll(.6);for(let i=0;i<=20;i++){wheel.axes[0]=-.2*i/20;poll(.02)}wheel.axes[0]=0;poll(.6)});ok('steering learned, asks for gas',/gas/.test(await txt('wStat')));
 if(out)await q.screenshot({path:out+'/wheel-setup.png'});
 const push=(c,to)=>q.evaluate(([c,to])=>{for(let i=0;i<=20;i++){peds.axes[c]=1+(to-1)*i/20-.004;poll(.02)}for(let i=20;i>=0;i--){peds.axes[c]=1+(to-1)*i/20;poll(.02)}poll(.6)},[c,to]);
 await push(2,-1);ok('gas learned, asks for brake',/brake/.test(await txt('wStat')));
 await push(1,-.4);ok('brake learned (load cell, part travel), asks for drift brake',/handbrake/.test(await txt('wStat')));
 await q.evaluate(()=>{wheel.buttons[5].value=1;poll(.1);wheel.buttons[5].value=0;poll()});ok('finished',/All set/.test(await txt('wStat')),await q.evaluate(()=>JSON.stringify(__k.WS.b)));
 await q.click('#wa-go');await q.evaluate(()=>{poll(.6);wheel.buttons[9].value=1;poll(.1);wheel.buttons[9].value=0;poll()});
 await q.click('#wfGo');await q.waitForFunction("!document.getElementById('wfInv').hidden");
 if(out)await q.screenshot({path:out+'/wheel-ready.png'});
 const r=(w,g,b)=>q.evaluate(([w,g,b])=>{wheel.axes[0]=w;peds.axes[2]=g;peds.axes[1]=b;poll();return{...__k.RIG}},[w,g,b]);
 let v=await r(0,1,1);ok('at rest nothing is pressed',v.deg==0&&!v.gas&&!v.brake);
 v=await r(.1,0,-.4);ok('45 deg right, half gas, full brake',v.deg==45&&Math.abs(v.gas-.5)<.03&&v.brake==1,JSON.stringify(v));
 await r(0,1,1);await q.click('#wOk');
 await q.evaluate(()=>{wheel.buttons[9].value=1;poll();wheel.buttons[9].value=0;poll()});ok('restart button starts a run',await q.evaluate(()=>__k.state)=='count');
 /* the built-in driver, turning the wheel and pressing the pedals instead of the game's inputs */
 for(const t of[2,0]){const l=await q.evaluate(async t=>{const K=__k,k=K.k;K.useTrack(t);K.start();sent.length=0;let time=0,off=0,mx=0;for(let i=0;i<1200&&K.state!='over';i++){
   const c=K.pilot(k,.9),lk=t==2?.7:.52,dl=Math.min(lk,Math.atan(1.05*K.getG()/Math.max(k.v*k.v,1))+(t==2?.38:.24));
   const a=c.steer*dl/lk*90;wheel.axes[0]=a/450;mx=Math.max(mx,Math.abs(a));peds.axes[2]=1-2*c.gas;peds.axes[1]=1-1.4*c.brake;K.wheelPoll(1/60);await usb();K.tick(1/120);K.tick(1/120);off+=k.off?1/60:0}
   const f=sent.filter(s=>s[0]==0x11).map(s=>128-s[2]);return{went:k.prog/K.N,off,mx,n:f.length,lo:Math.min(...f),hi:Math.max(...f)}},t);
  ok('track '+t+': drives cleanly on the wheel',l.went>.3&&l.off<1.5,JSON.stringify(l));ok('track '+t+': force both ways',l.n>50&&l.lo<-8&&l.hi>8)}
 /* turned right at speed: the tyres must push the wheel back left; past full lock, harder */
 const f=await q.evaluate(async()=>{const K=__k,k=K.k,go=async x=>{K.useTrack(0);K.start();for(let i=0;i<440;i++)K.tick(1/120);K.place(k,-6);k.vx=-Math.sin(k.yaw)*10;k.vz=-Math.cos(k.yaw)*10;wheel.axes[0]=x;peds.axes[2]=peds.axes[1]=1;let s=0;for(let i=0;i<20;i++){K.wheelPoll(1/60);await usb();K.tick(1/120)}for(let i=0;i<9;i++){K.wheelPoll(1/60);await usb()}return 128-sent.at(-1)[2]};return[await go(.04),await go(-.04),await go(.25)]});
 ok('force pulls back to centre',f[0]<0&&f[1]>0&&f[2]<=f[0],f.join());
 if(out){await q.evaluate(()=>{const K=__k;K.useTrack(2);K.start();for(let i=0;i<440;i++)K.tick(1/120);for(let i=0;i<150;i++){const c=K.pilot(K.k);wheel.axes[0]=c.steer*.12;peds.axes[2]=-1;K.wheelPoll(1/60);K.tick(1/120)}wheel.axes[0]=-.19;K.wheelPoll(1/60);K.tick(1/120);for(let i=0;i<9;i++)K.pose(1/60,1);K.draw();K.hud(true)});await q.screenshot({path:out+'/wheel-drive.png'})}
 await q.evaluate(()=>{sent.length=0;dispatchEvent(new Event('blur'))});ok('losing focus pauses and drops the force',await q.evaluate(()=>__k.state=='pause'&&sent.some(s=>s[0]==0x13)));
 await q.evaluate(()=>{plugged=[];poll()});ok('unplugged: back to keyboard help',/Arrow keys/.test(await txt('how')));
 await b.close();console.log(bad?bad+' failed':'all passed');process.exit(bad?1:0)})();
