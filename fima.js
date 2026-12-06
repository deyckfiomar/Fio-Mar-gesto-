/* Fio-Mar Gestor — integração com o Fima (IA no celular, sem internet). Contrato versão 1.
   Ponte A: "Perguntar ao Fima" no cartão "Não achou o defeito?" do Diagnóstico.
   Ponte B: "Exportar para o Fima" na aba Casos do Diagnóstico (só o dono).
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
