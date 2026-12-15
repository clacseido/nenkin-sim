const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const html = fs.readFileSync(require('node:path').join(__dirname, '..', 'index.html'), 'utf8');
const code = html.match(/          var summary = \$h\("mobileSummary"\);[\s\S]*?(?=          if \(fab && panel\) fab.addEventListener)/)?.[0];
assert.ok(code);
function harness() {
  const vals = new Map(), flags = new Set(), listeners = new Map();
  const width = { matches: true };
  const geometry={top:735,button:33};
  const fab={getBoundingClientRect:()=>({height:geometry.button})}, panel={hidden:true};
  const summary={style:{transform:''},getBoundingClientRect:()=>({top:geometry.top})};
  const vp={height:844,offsetTop:0,addEventListener(n,f){listeners.set(n,f);}};
  const window={innerHeight:844,visualViewport:vp,matchMedia:(q)=>{assert.equal(q,'(max-width: 879px)');return width;},addEventListener(n,f){listeners.set('win:'+n,f);},requestAnimationFrame(f){listeners.set('raf',f);return 1;}};
  const doc={documentElement:{style:{getPropertyValue:k=>vals.get(k),setProperty:(k,v)=>vals.set(k,v)}},body:{classList:{remove:k=>flags.delete(k),contains:k=>flags.has(k),toggle:(k,on)=>on ? flags.add(k) : flags.delete(k)}}};
  vm.runInNewContext(code,{window,document:doc,fab,panel,$h:id=>id==='mobileSummary'?summary:null});
  return {vals,flags,panel,vp,window,width,geometry,resize(){listeners.get('win:resize')();listeners.get('raf')();}};
}
const get=(c,k)=>parseInt(c.vals.get('--chat-'+k),10);
test('mobile chat clears thick or keyboard-lifted bars by at least 8px; desktop remains unaffected',()=>{
  const c=harness();
  assert.equal(get(c,'dock-bottom'),117);
  c.geometry.top=686; c.resize();
  assert.equal(get(c,'dock-bottom'),166);
  c.vp.offsetTop=69;c.vp.height=360;c.geometry.top=300;c.resize();
  assert.equal(c.window.innerHeight-get(c,'dock-bottom'),292);
  assert.equal(get(c,'panel-bottom'),get(c,'dock-bottom'));
  c.flags.add('has-mobile-actual-feedback'); c.resize();
  assert.equal(get(c,'panel-bottom'),get(c,'dock-bottom')+41);
  c.width.matches=false;c.resize();
  assert.equal(c.flags.has('chat-needs-space'),false);
  assert.match(html,/\.help-fab \{ position: static;/);
  assert.match(html,/body\.has-mobile-actual-feedback \.help-fab \{ position: fixed; bottom: var\(--chat-dock-bottom/);
  assert.match(html,/\.ms-feedback:not\(\[hidden\]\)/);
  assert.match(html,/<img class="ms-feedback-owl" src="icon-192.png" width="28" height="28" alt="" aria-hidden="true"\s*\/>/);
});
test('tight keyboard space temporarily hides the bar only while the chat is open, then restores it',()=>{
  const c=harness(); c.window.innerHeight=390;c.geometry.top=146;c.vp.offsetTop=34;c.vp.height=180;
  c.panel.hidden=false;c.resize();
  assert.ok(c.flags.has('chat-needs-space'));
  assert.equal(get(c,'dock-bottom'),184);
  assert.ok(get(c,'panel-space')>0);
  c.panel.hidden=true;c.resize();
  assert.equal(c.flags.has('chat-needs-space'),false);
  assert.equal(get(c,'dock-bottom'),252);
});
