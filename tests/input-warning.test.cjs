const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),{test}=require('node:test');
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
function element(text='') {
  const attrs=new Set(); let children=[text];
  return {
    get textContent(){return children.map(c=>typeof c==='string'?c:c.textContent).join('');},
    set textContent(v){children=[v];}, get children(){return children;},
    toggleAttribute(k,b){if(b)attrs.add(k);else attrs.delete(k);},hasAttribute(k){return attrs.has(k);},
    replaceChildren(...c){children=c;},querySelector(){return children.find(c=>typeof c!=='string' && c.hasAttribute('data-calc-input-error'));}
  };
}
const start=html.indexOf('        function markInputError(');
const stop=html.indexOf('node.replaceChildren(...chunks, text.slice(offset));',start);
assert.ok(start>=0 && stop>start);
const defs=html.slice(start,html.indexOf('\n        }',stop)+10);
const {accentInputReason}=vm.runInNewContext(defs+';({accentInputReason})',{document:{createElement:()=>element()}});
const warning='配偶者分の年金月額と内訳を、世帯の年金月額の範囲内で入力してください。';
const on=e=>e.hasAttribute('data-calc-input-error');
test('single and embedded warning preserve exact text; guidance and valid zero regain normal color',()=>{
  const s=element(warning);accentInputReason(s,warning);assert.ok(on(s));
  const prefix='受取時の税金は計算していません。';const inline=element(prefix+warning);
  accentInputReason(inline,warning);assert.equal(inline.textContent,prefix+warning);assert.ok(!on(inline));assert.equal(inline.querySelector().textContent,warning);
  accentInputReason(inline,'');assert.equal(inline.children.length,1);assert.equal(inline.textContent,prefix+warning);
  s.textContent='この条件での受取見込額と受取時の税金は0円です。';accentInputReason(s,'');assert.ok(!on(s));assert.equal(s.children.length,1);
});
test('two independent causes in one description are both marked without coloring the normal portion',()=>{
  const a='本人の入力を確認。',b='配偶者の入力を確認。',text=a+' '+b+' 参考。',el=element(text);
  accentInputReason(el,[b,a]);assert.deepEqual(el.children.filter(x=>x?.hasAttribute?.('data-calc-input-error')).map(x=>x.textContent),[a,b]);
  assert.equal(el.textContent,text);accentInputReason(el,'');assert.equal(el.children.length,1);
});
test('mandatory missing/invalid and unsupported are kept distinct; the new ink is screen-only with readable contrast',()=>{
  assert.match(html,/@media screen\s*\{\s*:root\s*\{\s*--calc-input-error:\s*#9a4200/);
  const L=s=>s.match(/../g).map(x=>parseInt(x,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((v,x,i)=>v+x*[.2126,.7152,.0722][i],0);
  for(const bg of ['ffffff','fbf7ec','e3ead9','fdf3dd']) assert.ok((L(bg)+.05)/(L('9a4200')+.05)>=4.5);
  assert.ok(html.includes('receiptInputReason("'+warning+'")'));
  assert.match(html,/if \(!note && \(e\.corp\|\|e\.fund\|\|e\.fukaAnnual\)\) note=/);
});

