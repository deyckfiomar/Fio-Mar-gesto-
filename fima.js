/* Fio-Mar Gestor — integração com o Fima (IA no celular, sem internet). Contrato versão 1.
   Ponte A: "Perguntar ao Fima" no cartão "Não achou o defeito?" do Diagnóstico.
   Ponte B: "Exportar para o Fima" na aba Casos do Diagnóstico (só o dono).
   Ponte C (2.69): "Esquemas para o Fima" em Esquemas → Gerenciar (só o dono).
   Nada vai para o servidor: o texto e o arquivo saem pelo próprio Android.
   Nunca enviar nome, telefone, CPF, endereço do cliente nem a placa. */
(function(G){
const PKG='com.fima.app',BAIXAR='https://github.com/deyckfiomar/Fima/releases/latest',ORIGEM='fio-mar-gestor';
const SUG='Já registrei os códigos, os sintomas e os testes que fiz e não encontrei o defeito. Com base em tudo, qual é o defeito mais provável? Diga o que os testes já descartaram e o que falta testar para confirmar.';
const LS=k=>{try{return localStorage.getItem(k)}catch(x){return null}},LSset=(k,v)=>{try{localStorage.setItem(k,v)}catch(x){}};
const android=()=>/Android/i.test(navigator.userAgent||'');
const esc=x=>String(x==null?'':x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pl=(n,a,b)=>n+' '+(n==1?a:b),hoje=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const DG_=()=>G.DG&&typeof G.DG.iaCtx=='function'?G.DG:null;

/* ---------- Ponte A ---------- */
function textoPergunta(o,pergunta){const D=DG_();if(!D)return'';
 return'Dados do diagnóstico registrados no app:\n\n'+D.iaCtx(o)+'\n\nPergunta do mecânico: '+(String(pergunta||'').trim()||SUG)}
function linkIntent(texto,num){
 const p=['S.texto='+encodeURIComponent(texto.slice(0,6000)),'S.origem='+ORIGEM,'S.os='+encodeURIComponent(String(num||'')),'S.browser_fallback_url='+encodeURIComponent(BAIXAR)].join(';');
 return'intent://perguntar#Intent;scheme=fima;package='+PKG+';'+p+';end'}
async function compartilha(texto,num){
 if(navigator.share){try{await navigator.share({title:'Perguntar ao Fima'+(num?' · O.S. '+num:''),text:texto});return 1}catch(x){if(x&&x.name=='AbortError')return 0}}
 try{await navigator.clipboard.writeText(texto);toast('Texto copiado. Cole no Fima.');return 1}catch(x){toast('Não deu para copiar o texto')}return 0}
G.fimaAbre=u=>{location.href=u};
G.fimaBtn=function(o){if(!o||!o.id)return'';try{
 return`<button type="button" class="fima-b" onclick="fimaPergunta('${esc(o.id)}')"><span class="fima-ic" aria-hidden="true">F</span><span>Perguntar ao Fima <small>grátis, sem internet</small></span></button>`}catch(x){return''}};
G.fimaPergunta=async function(oid,pergunta){const o=od(oid);if(!o)return;const t=textoPergunta(o,pergunta);if(!t)return toast('O Diagnóstico ainda está carregando. Tente de novo.');
 if(android()){toast('Abrindo o Fima…');G.fimaAbre(linkIntent(t,o.num));return}
 await compartilha(t,o.num)};
G.fimaCompartilha=async function(oid){const o=od(oid);if(!o)return;const t=textoPergunta(o);if(t)await compartilha(t,o.num)};

/* ---------- Ponte B ---------- */
const hash=s=>{let h=5381;for(let i=0;i<s.length;i++)h=((h<<5)+h+s.charCodeAt(i))|0;return(h>>>0).toString(36)};
const mapa=()=>{try{const m=JSON.parse(LS('fima_exp')||'{}');return m&&typeof m=='object'?m:{}}catch(x){return{}}};
const isoLocal=d=>{const z=-d.getTimezoneOffset(),p=n=>String(Math.floor(Math.abs(n))).padStart(2,'0');
 return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate())+'T'+p(d.getHours())+':'+p(d.getMinutes())+':'+p(d.getSeconds())+(z>=0?'+':'-')+p(z/60)+':'+p(z%60)};
/* lista {c (caso do pacote), h (assinatura), novo} */
function lista(){const D=DG_();if(!D||typeof D.fimaCasos!='function')return[];const m=mapa();
 return D.fimaCasos().map(x=>{let c;try{c=D.fimaCaso(x)}catch(e){return null}const h=hash(JSON.stringify(c)),a=m[c.id];return{c,h,novo:!a||a[0]!==h}}).filter(Boolean)}
G.fimaExpHTML=function(){try{if(!DONO())return'';const L=lista();if(!L.length)return'';const n=L.filter(x=>x.novo).length;
 return`<div class="fbar fima-exp"><span><b>Fima</b> · ${n?pl(n,'caso novo','casos novos')+' para mandar':'tudo já foi mandado'}</span><button type="button" class="sm" onclick="fimaExporta()">Exportar para o Fima</button></div>`}catch(x){return''}};
G.fimaExporta=function(){if(!DONO())return;const L=lista();if(!L.length)return toast('Nenhum caso resolvido para exportar');const n=L.filter(x=>x.novo).length,u=LS('fima_ultima_export');
 document.getElementById('modal').innerHTML=`<div class="ov"><div class="md fima-md" role="dialog" aria-modal="true" aria-label="Exportar para o Fima"><h2 style="margin-top:0">Exportar para o Fima</h2>
 <p class="muted">Manda os casos resolvidos para a memória do Fima, no celular. Vai só o carro, a queixa, os sintomas, os códigos, os testes, o defeito e a solução. <b>Sem nome, telefone nem placa do cliente.</b></p>
 ${u?`<p class="muted fima-ult">Última exportação: ${esc(new Date(u).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'}))}</p>`:''}
 <button type="button" class="pr fima-op" ${n?'':'disabled'} onclick="fimaExpVai(0)">${n?'Exportar '+pl(n,'caso novo','casos novos'):'Nenhum caso novo'}</button>
 <button type="button" class="fima-op" onclick="fimaExpVai(1)">Exportar todos (${L.length})</button>
 <small class="muted fima-dica">No compartilhar, escolha o Fima. Se o arquivo for para Downloads, abra o Fima e use “Importar do Gestor”.</small>
 <button type="button" class="fima-op" onclick="closeM()">Fechar</button></div></div>`};
G.fimaPacote=function(todos){const L=lista().filter(x=>todos||x.novo),agora=isoLocal(new Date()),m=mapa();
 const casos=L.map(x=>{const a=m[x.c.id];return{...x.c,atualizado_em:a&&a[0]===x.h&&a[1]?a[1]:agora}});
 return{pacote:{formato:'fima-pacote',versao:1,origem:ORIGEM,versao_origem:G.APP_VER||(typeof APP_VER!='undefined'?APP_VER:''),gerado_em:agora,casos},L,agora}};
G.fimaExpVai=async function(todos){if(!DONO())return;const{pacote,L,agora}=fimaPacote(todos);if(!L.length)return toast('Nenhum caso para exportar');
 const nome='fima-casos-'+hoje()+'.fima.json',blob=new Blob([JSON.stringify(pacote)],{type:'application/json'});let ok=0;
 let arq=null;try{arq=new File([blob],nome,{type:'application/json'})}catch(x){}
 if(arq&&navigator.canShare&&navigator.canShare({files:[arq]})){
  try{await navigator.share({files:[arq],title:'Exportar para o Fima'});ok=1}catch(x){if(x&&x.name=='AbortError')return}}
 if(!ok){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=nome;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000);ok=2}
 const m=mapa();L.forEach(x=>{const a=m[x.c.id];m[x.c.id]=[x.h,a&&a[0]===x.h&&a[1]?a[1]:agora]});LSset('fima_exp',JSON.stringify(m));LSset('fima_ultima_export',new Date().toISOString());
 closeM();if(typeof render=='function'&&S&&S.v=='diag')render(1);
 toast(ok==2?'Arquivo salvo em Downloads. No Fima, use “Importar do Gestor”.':pl(L.length,'caso enviado','casos enviados')+' para o Fima')};

/* ---------- Ponte C (2.69): esquemas elétricos → Fima ----------
   Gera um .zip (sem compressão: PDF já é compactado) com uma pasta por carro:
   os PDFs, o texto das folhas SVG e um "Conectores, pinos, fusíveis e componentes.txt".
   Na raiz vai o fima-esquemas.json, que diz ao Fima para separar por carro e trocar a cópia antiga.
   O Chrome não compartilha .zip, então o arquivo vai para Downloads; no Fima: Memória → Importar. */
const CRCT=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0}return t})();
function crc32(u8){let c=0xFFFFFFFF;for(let i=0;i<u8.length;i++)c=CRCT[(c^u8[i])&255]^(c>>>8);return(c^0xFFFFFFFF)>>>0}
function ZipW(){const parts=[],cen=[],enc=new TextEncoder(),d=new Date();let off=0,n=0;
 const tm=(d.getHours()<<11)|(d.getMinutes()<<5)|(d.getSeconds()>>1),dt=((d.getFullYear()-1980)<<9)|((d.getMonth()+1)<<5)|d.getDate();
 return{n:()=>n,tam:()=>off,
  /* dado: Blob ou texto. Guarda o Blob (o navegador pode deixar em disco), não os bytes. */
  async add(nome,dado){const b=typeof dado=='string'?new Blob([dado]):dado,u8=new Uint8Array(await b.arrayBuffer()),crc=crc32(u8),sz=u8.length,nm=enc.encode(nome);
   const h=new DataView(new ArrayBuffer(30));h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint16(6,0x0800,true);h.setUint16(8,0,true);h.setUint16(10,tm,true);h.setUint16(12,dt,true);h.setUint32(14,crc,true);h.setUint32(18,sz,true);h.setUint32(22,sz,true);h.setUint16(26,nm.length,true);h.setUint16(28,0,true);
   const c=new DataView(new ArrayBuffer(46));c.setUint32(0,0x02014b50,true);c.setUint16(4,20,true);c.setUint16(6,20,true);c.setUint16(8,0x0800,true);c.setUint16(10,0,true);c.setUint16(12,tm,true);c.setUint16(14,dt,true);c.setUint32(16,crc,true);c.setUint32(20,sz,true);c.setUint32(24,sz,true);c.setUint16(28,nm.length,true);c.setUint32(42,off,true);
   parts.push(h.buffer,nm,b);cen.push(c.buffer,nm);off+=30+nm.length+sz;n++},
  blob(){let cs=0;cen.forEach(x=>cs+=x.byteLength);const e=new DataView(new ArrayBuffer(22));e.setUint32(0,0x06054b50,true);e.setUint16(8,n,true);e.setUint16(10,n,true);e.setUint32(12,cs,true);e.setUint32(16,off,true);
   return new Blob([...parts,...cen,e.buffer],{type:'application/zip'})}}}
const nomeArq=s=>String(s||'').replace(/[\\/:*?"<>|\u0000-\u001f]+/g,'-').replace(/\s+/g,' ').trim().slice(0,90)||'sem nome';
const mapaE=()=>{try{const m=JSON.parse(LS('fima_esq')||'{}');return m&&typeof m=='object'?m:{}}catch(x){return{}}};
const assinE=x=>[x.arquivo_path||'',x.titulo||'',x.sistema_id||''].join('|');
const extDe=x=>{const t=String(x.tipo||'').toLowerCase(),p=String(x.arquivo_path||'').toLowerCase().split('.').pop();return t=='pdf'||p=='pdf'?'pdf':t=='svg'||p=='svg'?'svg':'img'};
async function catE(){if(typeof esqCarrega=='function')await esqCarrega('esq');const E=G.ESQ;if(!E||!E.carregaCat)throw new Error('Os esquemas não carregaram.');await E.carregaCat();return E}
/* texto de uma folha SVG: os <text> na ordem de cima para baixo, juntando os da mesma altura */
function textoSvg(src){const doc=new DOMParser().parseFromString(src,'image/svg+xml');const L=[];
 doc.querySelectorAll('text').forEach(t=>{const s=(t.textContent||'').replace(/\s+/g,' ').trim();if(!s)return;const y=parseFloat(t.getAttribute('y')||(t.querySelector('tspan')||{getAttribute:()=>0}).getAttribute('y'))||0,x=parseFloat(t.getAttribute('x'))||0;L.push({s,y,x})});
 L.sort((a,b)=>a.y-b.y||a.x-b.x);const out=[];let y0=null,lin=[];L.forEach(p=>{if(y0!=null&&Math.abs(p.y-y0)>3){out.push(lin.join(' | '));lin=[]}y0=p.y;lin.push(p.s)});if(lin.length)out.push(lin.join(' | '));return out.join('\n')}
/* conectores, pinos, fusíveis e componentes do carro, em texto que o Fima entende */
async function textoCarro(E,v,esqs){const q=E.q,nome=q.vNome(v),sub=q.vSub(v),L=['Carro: '+nome+(sub?' ('+sub+')':''),'Origem: Fio-Mar Gestor, esquemas elétricos',''];
 const ids=esqs.map(x=>x.id);let con=[],pin=[],fus=[];
 if(ids.length){con=await q.res(SB.from('esq_conectores').select('*').in('esquema_id',ids).eq('oficina_id',OF))||[];
  const cids=con.map(c=>c.id);for(let i=0;i<cids.length;i+=150)pin=pin.concat(await q.res(SB.from('esq_pinos').select('*').in('conector_id',cids.slice(i,i+150)))||[])}
 fus=await q.res(SB.from('esq_fusiveis').select('*').eq('veiculo_id',v.id).eq('oficina_id',OF))||[];
 esqs.forEach(x=>{const cs=con.filter(c=>c.esquema_id==x.id).sort((a,b)=>q.natural(a.codigo,b.codigo));if(!cs.length)return;
  L.push('## Conectores e pinos — '+(x.titulo||'Esquema')+(q.sist(x.sistema_id).nome?' ('+q.sist(x.sistema_id).nome+')':''),'');
  cs.forEach(c=>{L.push('Conector '+(c.codigo||'')+(c.descricao?' — '+c.descricao:'')+' ('+nome+'):');
   pin.filter(p=>p.conector_id==c.id).sort((a,b)=>q.natural(a.numero,b.numero)).forEach(p=>L.push('Pino '+(p.numero||'?')+' do conector '+(c.codigo||'')+(p.cor_fio?' | Cor do fio: '+p.cor_fio:'')+(p.funcao?' | Função: '+p.funcao:'')+(p.valor_esperado?' | Valor esperado: '+p.valor_esperado:'')));
   L.push('')})});
 if(fus.length){L.push('## Fusíveis e relés — '+nome,'');
  fus.slice().sort((a,b)=>q.natural((a.caixa||'')+' '+a.posicao,(b.caixa||'')+' '+b.posicao)).forEach(f=>L.push((f.tipo=='rele'?'Relé ':'Fusível ')+(f.posicao||'?')+(f.amperagem?' | '+String(f.amperagem).replace('.',',')+' A':'')+(f.circuito?' | Circuito: '+f.circuito:'')+(f.caixa?' | Caixa: '+f.caixa:'')+(f.localizacao_caixa?' ('+f.localizacao_caixa+')':'')));L.push('')}
 const cp=E.compsDe?E.compsDe(v.id):[];
 if(cp.length){L.push('## Componentes e dados técnicos — '+nome,'');
  cp.forEach(c=>{L.push('Componente: '+(c.nome||'')+(c.sigla?' ('+c.sigla+')':''));
   (c.tabelas||[]).forEach(t=>{if(t.titulo)L.push(t.titulo+':');const C0=t.colunas||[];(t.linhas||[]).forEach(r=>L.push(C0.length>2?r.map((x,i)=>(C0[i]?C0[i]+': ':'')+x).join(' | '):r.join(': ')))});
   (Array.isArray(c.notas)?c.notas:c.notas?[c.notas]:[]).forEach(n=>L.push('Obs.: '+n));L.push('')})}
 return{txt:L.join('\n'),tem:con.length+fus.length+cp.length>0}}
async function blobEsq(E,x){const a=E.C.off&&E.C.off[x.id]&&(await IDB.get('esq:arq:'+x.id));if(a&&a.blob)return a.blob;if(!x.arquivo_path)return null;return E.blobDe(x.arquivo_path,1800)}
function listaE(E,todos){const C0=E.q.cat(),m=mapaE();return C0.esquemas.filter(x=>x.arquivo_path&&E.q.veic(x.veiculo_id)&&(todos||m[x.id]!==assinE(x)))}
G.fimaEsqAbre=async function(){toast('Abrindo…');let E;try{E=await catE()}catch(x){return toast(String(x.message||x),'erro')}
 const T=listaE(E,1),N=listaE(E,0),u=LS('fima_esq_ultima'),cars=L=>new Set(L.map(x=>x.veiculo_id)).size;
 if(!T.length)return toast('Nenhum esquema com arquivo para exportar');
 document.getElementById('modal').innerHTML=`<div class="ov"><div class="md fima-md" role="dialog" aria-modal="true" aria-label="Esquemas para o Fima"><h2 style="margin-top:0">Esquemas para o Fima</h2>
 <p class="muted">Gera um arquivo .zip com os esquemas (PDF), o texto das folhas SVG e os conectores, pinos, fusíveis e componentes de cada carro. O Fima guarda tudo no celular e responde sem internet, dizendo de qual esquema tirou.</p>
 ${u?`<p class="muted fima-ult">Última exportação: ${esc(new Date(u).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'}))}</p>`:''}
 <button type="button" class="pr fima-op" ${N.length?'':'disabled'} onclick="fimaEsqVai(0)">${N.length?'Exportar '+pl(N.length,'esquema novo','esquemas novos')+' ('+pl(cars(N),'carro','carros')+')':'Nenhum esquema novo'}</button>
 <button type="button" class="fima-op" onclick="fimaEsqVai(1)">Exportar todos (${pl(T.length,'esquema','esquemas')}, ${pl(cars(T),'carro','carros')})</button>
 <div id="fima-esq-prog" class="muted fima-dica" role="status"></div>
 <small class="muted fima-dica">O arquivo vai para <b>Downloads</b>. No Fima: ☰ → Memória → “Importar PDFs, textos ou pastas .zip” e escolha o <b>fima-esquemas</b>. Exportar de novo troca a cópia antiga no Fima, sem duplicar. Fotos (PNG/JPG) não vão: o Fima ainda não lê imagem solta.</small>
 <button type="button" class="fima-op" onclick="closeM()">Fechar</button></div></div>`};
let rodandoE=false;
G.fimaEsqVai=async function(todos){if(rodandoE)return;let E;try{E=await catE()}catch(x){return toast(String(x.message||x),'erro')}
 const L=listaE(E,todos),q=E.q,prog=t=>{const el=document.getElementById('fima-esq-prog');if(el)el.textContent=t};if(!L.length)return toast('Nenhum esquema para exportar');
 rodandoE=true;document.querySelectorAll('.fima-md .fima-op').forEach(b=>{if(b.textContent!='Fechar')b.disabled=true});
 const Z=ZipW(),porCarro={},feitos=[],pulados=[],falhas=[],agora=isoLocal(new Date());
 L.forEach(x=>{(porCarro[x.veiculo_id]=porCarro[x.veiculo_id]||[]).push(x)});
 const manifesto={formato:'fima-esquemas',versao:1,origem:ORIGEM,versao_origem:G.APP_VER||(typeof APP_VER!='undefined'?APP_VER:''),gerado_em:agora,carros:[]};
 const pastas=new Set();let i=0;
 try{for(const vid of Object.keys(porCarro)){const v=q.veic(vid),es=porCarro[vid].sort((a,b)=>q.natural(a.titulo,b.titulo));
   let pasta=nomeArq(q.vNome(v)+(q.anos(v)?' '+q.anos(v):''));while(pastas.has(pasta.toLowerCase()))pasta+='+';pastas.add(pasta.toLowerCase());
   const car={pasta,nome:q.vNome(v),marca:q.marca(q.modelo(v.modelo_id).marca_id).nome||'',modelo:q.modelo(v.modelo_id).nome||'',motor:v.motor||'',versao:v.versao||'',anos:q.anos(v),combustivel:v.combustivel||'',arquivos:[]};
   const usados=new Set();const nomeU=(b,ext)=>{let n=nomeArq(b),k=2;while(usados.has((n+'.'+ext).toLowerCase()))n=nomeArq(b)+' ('+(k++)+')';usados.add((n+'.'+ext).toLowerCase());return n+'.'+ext};
   for(const x of es){i++;prog('Preparando '+i+' de '+L.length+': '+q.vNome(v)+' — '+(x.titulo||''));const ext=extDe(x);
    if(ext=='img'){pulados.push(x);continue}
    try{const b=await blobEsq(E,x);if(!b)throw new Error('sem arquivo');
     if(ext=='pdf'){const nm=nomeU(x.titulo||'Esquema','pdf');await Z.add(pasta+'/'+nm,b);car.arquivos.push({arquivo:nm,titulo:x.titulo||'',sistema:q.sist(x.sistema_id).nome||'',esquema_id:x.id})}
     else{const t=textoSvg(await b.text());if(!t.trim()){pulados.push(x);continue}const nm=nomeU(x.titulo||'Folha','txt');
      await Z.add(pasta+'/'+nm,'Carro: '+q.vNome(v)+'\nFolha: '+(x.titulo||'')+(q.sist(x.sistema_id).nome?' ('+q.sist(x.sistema_id).nome+')':'')+'\nOrigem: Fio-Mar Gestor (texto da folha SVG)\n\n'+t);car.arquivos.push({arquivo:nm,titulo:x.titulo||'',sistema:q.sist(x.sistema_id).nome||'',esquema_id:x.id})}
     feitos.push(x)}catch(z){falhas.push(x)}}
   prog('Lendo conectores, pinos e fusíveis: '+q.vNome(v));
   try{const tc=await textoCarro(E,v,q.cat().esquemas.filter(x=>x.veiculo_id==vid));if(tc.tem){const nm='Conectores, pinos, fusíveis e componentes.txt';await Z.add(pasta+'/'+nm,tc.txt);car.arquivos.push({arquivo:nm,titulo:'Conectores, pinos, fusíveis e componentes',sistema:'',esquema_id:''})}}catch(z){falhas.push({titulo:'pinos de '+q.vNome(v)})}
   if(car.arquivos.length)manifesto.carros.push(car)}
  if(!Z.n())throw new Error(falhas.length?'Não consegui baixar os arquivos. Confira a internet.':'Nada para exportar.');
  if(Z.tam()>3.9e9)throw new Error('Arquivo grande demais. Exporte só os novos.');
  await Z.add('fima-esquemas.json',JSON.stringify(manifesto,null,1));
  const nome='fima-esquemas-'+hoje()+'.zip',blob=Z.blob(),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=nome;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),120000);
  const m=mapaE();feitos.forEach(x=>{m[x.id]=assinE(x)});LSset('fima_esq',JSON.stringify(m));LSset('fima_esq_ultima',new Date().toISOString());
  closeM();toast(pl(feitos.length,'esquema','esquemas')+' em '+nome+' (Downloads)'+(falhas.length?'. '+pl(falhas.length,'falhou','falharam')+': exporte de novo depois':'')+(pulados.length?'. '+pl(pulados.length,'foto ficou','fotos ficaram')+' de fora':''))}
 catch(x){prog('');toast(String(x.message||x),'erro');document.querySelectorAll('.fima-md .fima-op').forEach(b=>b.disabled=false)}
 finally{rodandoE=false}};

/* ---------- visual ---------- */
const st=document.createElement('style');st.id='fima-css';st.textContent=`
.iaaj>button.fima-b{display:flex;align-items:center;justify-content:center;gap:10px;width:100%;min-height:48px;margin-top:10px;background:var(--sf);color:var(--ink);border:1px solid var(--ln);border-radius:12px;font-size:16px;font-weight:600;padding:8px 14px}
.iaaj>button.fima-b small{display:block;font-weight:400;font-size:13px;color:var(--mut);line-height:1.2}
.iaaj>button.fima-b>span:last-child{text-align:left}
.fima-ic{display:inline-flex;align-items:center;justify-content:center;width:26px;height:26px;border-radius:8px;background:#17181A;color:#F5B700;font-weight:800;font-size:15px;flex:none}
.fima-exp{display:flex;align-items:center;gap:10px;flex-wrap:wrap}.fima-exp>span{flex:1;min-width:150px}
.fima-md .fima-op{display:block;width:100%;min-height:48px;margin-top:10px;font-size:16px}.fima-md .fima-dica{display:block;margin-top:10px;font-size:13px;line-height:1.4}.fima-md .fima-ult{margin:-4px 0 4px;font-size:14px}`;
document.head.appendChild(st);
})(window);
