/* Fio-Mar Gestor — Ligar ao Muse (Meta). 2.70.0 (leitura) · 2.71.0 (gravar, desligado por padrão)
   Só o dono. Gera uma chave para o conector "muse-mcp" (Supabase). Gravar só com "Deixar o Muse gravar" ligado.
   A chave aparece uma vez; o banco guarda só o SHA-256 dela (tabela muse_chaves).
   Entra nas Configurações pelo cfgExtra (mais.js), sem mexer em outra tela. */
(function(G){
const URL_MCP=(typeof SB_URL=='string'?SB_URL:'https://jnlzgximqqeknrzsqxcz.supabase.co')+'/functions/v1/muse-mcp';
const esc=x=>String(x==null?'':x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const dono=()=>{try{return typeof DONO=='function'&&DONO()}catch(x){return false}};
const em=()=>{try{return String(SES&&SES.user&&SES.user.email||'').toLowerCase()}catch(x){return''}};
const of=()=>{try{return OF||''}catch(x){return''}};
const sb=()=>{try{return SB||null}catch(x){return null}};
const dt=s=>{if(!s)return'';const d=new Date(s);return isNaN(d)?'':d.toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})};
const b64u=b=>btoa(String.fromCharCode(...b)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
async function sha(s){const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s));return[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('')}
const rede=e=>/fetch|network|internet|offline/i.test(String(e&&e.message||e));
const M=G.MUSE={L:null,carregando:0,erro:''};
const grava=()=>!!(M.L&&M.L[0]&&M.L[0].pode_gravar);
const PEDIDO=()=>`Quero ligar o sistema da minha oficina, o Fio-Mar Gestor. É um servidor MCP remoto (HTTP).
Endereço: ${URL_MCP}
Autenticação: cabeçalho "Authorization: Bearer" com a minha chave. Vou digitar a chave no campo seguro de credenciais, não aqui no chat.
Monte a integração, liste e teste as ferramentas de leitura e salve como habilidade com o nome "Fio-Mar Gestor".${grava()?`
Ela também grava (agendar, abrir e montar O.S., orçamento, cadastrar cliente e carro). Antes de gravar qualquer coisa, me mostre um resumo e peça a minha confirmação.`:''}`;
const ATUALIZA='Atualize a integração "Fio-Mar Gestor": liste de novo as ferramentas do servidor, porque agora ele também grava (agendar, abrir e montar O.S., orçamento). Antes de gravar qualquer coisa, me mostre um resumo e peça a minha confirmação.';

async function carrega(){const c=sb();if(!c||!of()){M.erro='Entre na sua conta para ligar o Muse.';return}
 if(!navigator.onLine){M.erro='Precisa de internet para ver a ligação com o Muse.';return}
 M.carregando=1;M.erro='';
 try{const r=await c.from('muse_chaves').select('id,fim,nome,criado_em,usado_em,usos,hash,email,oficina_id,pode_gravar').eq('oficina_id',of());
  if(r.error)throw r.error;M.L=(r.data||[]).sort((a,b)=>String(b.criado_em||'').localeCompare(String(a.criado_em||'')));
  try{const x=await c.from('muse_acoes').select('ferramenta,resumo,criado_em,ok').eq('oficina_id',of()).order('criado_em',{ascending:false}).limit(15);
   M.A=x.error?[]:(x.data||[]).sort((a,b)=>String(b.criado_em||'').localeCompare(String(a.criado_em||''))).slice(0,15)}catch(y){M.A=[]}}
 catch(e){M.L=null;M.erro=/relation|does not exist|42P01/i.test(String(e&&e.message||e))?'O banco ainda não tem a parte do Muse.':'Não consegui ver a ligação com o Muse agora. Tente de novo.'}
 M.carregando=0;pinta()}
function corpo(){
 if(M.erro)return`<p class="muted" style="margin:0 0 10px">${esc(M.erro)}</p><button type="button" class="sm" onclick="museRecarrega()">Tentar de novo</button>`;
 if(M.L==null)return'<p class="muted" style="margin:0">Carregando…</p>';
 const k=M.L[0],A=M.A||[];
 const ajuda=`<p class="muted" style="font-size:15px;margin:0 0 10px">O Muse (IA da Meta) passa a responder sobre a oficina: pátio, O.S., quem deve, agenda, histórico do carro e pinos dos esquemas.${k&&k.pode_gravar?'':' <b>Só lê:</b> não muda nada no app.'}</p>`;
 if(!k)return ajuda+`<p class="muted" style="font-size:15px;margin:0 0 12px">Os dados vão para a nuvem da Meta quando você pergunta (nomes e telefones de clientes também).</p><button type="button" class="pr muse-b" onclick="museGera()">Gerar chave do Muse</button>`;
 return ajuda+`<div class="muse-st"><b>Ligado</b> · chave terminando em <code>${esc(k.fim)}</code><br><span class="muted">Criada em ${esc(dt(k.criado_em))||'—'} · ${k.usos?`usada ${k.usos} ${k.usos==1?'vez':'vezes'}, a última em ${esc(dt(k.usado_em))}`:'ainda não usada'}</span></div>
 <div class="muse-grv${k.pode_gravar?' on':''}"><div><b>Deixar o Muse gravar</b> · ${k.pode_gravar?'<span class="muse-lig">ligado</span>':'desligado'}<br><span class="muted">${k.pode_gravar?'Ele pode agendar, abrir e montar a O.S., fazer orçamento e cadastrar cliente e carro, sempre pedindo a sua confirmação. Concluir, entregar, receber e excluir continuam só no app.':'Ligue para ele poder agendar, abrir e montar a O.S. e fazer orçamento.'}</span></div><button type="button" class="${k.pode_gravar?'sm':'pr sm'} muse-gb" onclick="museGrava(${k.pode_gravar?0:1})">${k.pode_gravar?'Desligar gravação':'Ligar gravação'}</button></div>
 ${A.length?`<details class="muse-ac"><summary>O que o Muse fez (${A.length})</summary><ul>${A.map(x=>`<li><span class="muted">${esc(dt(x.criado_em))}</span> ${esc(x.resumo||x.ferramenta)}</li>`).join('')}</ul></details>`:''}
 <div class="muse-bs"><button type="button" class="sm" onclick="museComo()">Como ligar no Muse</button><button type="button" class="sm" onclick="museGera(1)">Gerar chave nova</button><button type="button" class="sm muse-des" onclick="museDesliga()">Desligar</button></div>`}
function pinta(){const e=document.getElementById('museBox');if(e)e.innerHTML=corpo()}
const sec=()=>`<div class="card" id="museBox">${corpo()}</div>`;

/* entra nas Configurações: depois do que o mais.js já mostra */
const antes=G.cfgExtra;
G.cfgExtra=function(){const a=typeof antes=='function'?antes():'';let b='';
 try{if(dono()&&typeof cfgSec=='function'){b=cfgSec('muse','Ligar ao Muse (Meta)',sec());if(!M.carregando&&(M.L==null||M.of!=of())){M.of=of();setTimeout(carrega,0)}}}catch(x){b=''}
 return a+b};
G.museRecarrega=function(){M.L=null;M.erro='';pinta();carrega()};

G.museGera=async function(nova){if(!dono())return;const c=sb();if(!c||!of())return toast('Entre na sua conta primeiro');
 if(!navigator.onLine)return toast('Precisa de internet para gerar a chave');
 if(!(crypto&&crypto.subtle))return toast('Este navegador não consegue gerar a chave');
 const r=new Uint8Array(32);crypto.getRandomValues(r);const k='fmm_'+b64u(r),h=await sha(k),velhas=(M.L||[]).slice();
 const ins=await c.from('muse_chaves').insert({oficina_id:of(),email:em(),hash:h,fim:k.slice(-4),nome:'Muse',pode_gravar:!!(nova&&velhas[0]&&velhas[0].pode_gravar)});
 if(ins.error)return toast(rede(ins.error)?'Sem internet: a chave não foi gerada.':'Não consegui gerar a chave. Tente de novo.');
 /* chave nova primeiro; a velha sai depois (nunca fica sem nenhuma por erro no meio) */
 if(nova&&velhas.length)for(const v of velhas)await c.from('muse_chaves').delete().eq('id',v.id);
 mostra(k);carrega()};

function mostra(k){const box=document.getElementById('modal');if(!box)return;
 box.innerHTML=`<div class="ov"><div class="md muse-md" role="dialog" aria-modal="true" aria-label="Chave do Muse"><h2 style="margin-top:0">Chave do Muse</h2>
 <p class="muse-aviso"><b>A chave aparece só agora.</b> Copie e coloque no Muse. Se perder, é só gerar outra.</p>
 <label class="muse-l">1. Mande este pedido para o Muse</label><textarea class="muse-t" readonly rows="6">${esc(PEDIDO())}</textarea><button type="button" class="pr muse-c" data-t="${esc(PEDIDO())}" onclick="museCopia(this)">Copiar pedido</button>
 <label class="muse-l">2. Quando ele pedir a credencial, cole a chave no campo seguro (não na conversa)</label><code class="muse-k">${esc(k)}</code><button type="button" class="pr muse-c" data-t="${esc(k)}" onclick="museCopia(this)">Copiar chave</button>
 <p class="muted" style="font-size:13px;margin:10px 0 0">3. No Muse, deixe as ações em "só leitura". Para cortar o acesso, toque em Desligar aqui.</p>
 <button type="button" class="muse-c" onclick="closeM()">Pronto</button></div></div>`}
G.museComo=function(){const box=document.getElementById('modal');if(!box)return;
 box.innerHTML=`<div class="ov"><div class="md muse-md" role="dialog" aria-modal="true" aria-label="Como ligar no Muse"><h2 style="margin-top:0">Como ligar no Muse</h2>
 <p class="muted" style="font-size:15px">Mande o pedido abaixo para o Muse. Quando ele pedir a credencial, use a chave que apareceu ao gerar. Se você não guardou, toque em "Gerar chave nova".</p>
 <textarea class="muse-t" readonly rows="7">${esc(PEDIDO())}</textarea><button type="button" class="pr muse-c" data-t="${esc(PEDIDO())}" onclick="museCopia(this)">Copiar pedido</button>
 <button type="button" class="muse-c" onclick="closeM()">Fechar</button></div></div>`};
G.museCopia=async function(b){const t=b&&b.getAttribute('data-t')||'';try{await navigator.clipboard.writeText(t);toast('Copiado')}catch(x){toast('Não deu para copiar. Segure o texto para copiar.')}};

G.museGrava=async function(on){if(!dono())return;const c=sb(),k=(M.L||[])[0];if(!c||!k)return;
 if(!navigator.onLine)return toast('Precisa de internet para mudar');
 const r=await c.from('muse_chaves').update({pode_gravar:!!on}).eq('id',k.id);
 if(r.error)return toast(rede(r.error)?'Sem internet: nada mudou.':'Não consegui mudar. Tente de novo.');
 k.pode_gravar=!!on;pinta();
 if(on)museAviso();else toast('Gravação desligada: o Muse volta a só ler (em até 15 segundos)')};
function museAviso(){const box=document.getElementById('modal');if(!box)return;
 box.innerHTML=`<div class="ov"><div class="md muse-md" role="dialog" aria-modal="true" aria-label="Muse pode gravar"><h2 style="margin-top:0">Muse pode gravar</h2>
 <p class="muse-aviso">Agora ele pode <b>agendar, abrir e montar a O.S., fazer orçamento e cadastrar cliente e carro</b>. Concluir, entregar, receber pagamento, aprovar orçamento e excluir continuam só no app.</p>
 <label class="muse-l">Mande isto para o Muse, para ele ver as ferramentas novas</label><textarea class="muse-t" readonly rows="5">${esc(ATUALIZA)}</textarea><button type="button" class="pr muse-c" data-t="${esc(ATUALIZA)}" onclick="museCopia(this)">Copiar pedido</button>
 <p class="muted" style="font-size:13px;margin:10px 0 0">Tudo o que ele gravar aparece em "O que o Muse fez", aqui nas Configurações.</p>
 <button type="button" class="muse-c" onclick="closeM()">Pronto</button></div></div>`}
G.museDesliga=async function(){if(!dono())return;const c=sb();if(!c)return;const L=(M.L||[]).slice();if(!L.length)return;
 if(!navigator.onLine)return toast('Precisa de internet para desligar');
 for(const v of L){const r=await c.from('muse_chaves').delete().eq('id',v.id);if(r.error)return toast(rede(r.error)?'Sem internet: o Muse continua ligado.':'Não consegui desligar. Tente de novo.')}
 M.L=[];pinta();
 const volta=async()=>{for(const v of L){await c.from('muse_chaves').insert({id:v.id,oficina_id:v.oficina_id,email:v.email,hash:v.hash,fim:v.fim,nome:v.nome||'Muse',pode_gravar:!!v.pode_gravar})}carrega()};
 if(typeof desfazCom=='function')desfazCom('Muse desligado',volta);else toast('Muse desligado')};

const st=document.createElement('style');st.id='muse-css';st.textContent=`
#museBox .muse-b{width:100%;min-height:48px;font-size:17px}
#museBox .muse-st{font-size:15px;line-height:1.5;margin:0 0 12px}#museBox .muse-st code{font-size:15px}
#museBox .muse-bs{display:flex;flex-wrap:wrap;gap:8px}#museBox .muse-bs button{min-height:44px;flex:1 1 140px}
#museBox .muse-des{color:var(--bad)}
#museBox .muse-grv{display:flex;gap:10px;align-items:center;flex-wrap:wrap;border:1px solid var(--ln,#ddd);border-radius:12px;padding:10px 12px;margin:0 0 12px;font-size:15px;line-height:1.45}
#museBox .muse-grv>div{flex:1 1 200px}#museBox .muse-grv .muted{font-size:13px}
#museBox .muse-grv.on{border-color:var(--ok);background:rgba(46,139,87,.07)}#museBox .muse-lig{color:var(--ok);font-weight:700}
#museBox .muse-gb{min-height:44px;flex:1 1 140px}
#museBox .muse-ac{margin:0 0 12px;font-size:15px}#museBox .muse-ac summary{min-height:40px;display:flex;align-items:center;font-weight:600;cursor:pointer}
#museBox .muse-ac ul{margin:4px 0 0;padding-left:18px}#museBox .muse-ac li{margin:4px 0;line-height:1.4}
.muse-md .muse-aviso{background:#FFF6D6;border:1px solid #F5B700;color:#17181A;border-radius:10px;padding:10px 12px;font-size:15px;margin:0 0 12px}
.muse-md .muse-l{display:block;font-weight:600;margin:14px 0 6px;font-size:15px}
.muse-md .muse-t{width:100%;box-sizing:border-box;font-size:15px;line-height:1.4;border-radius:10px;padding:8px;resize:vertical}
.muse-md .muse-k{display:block;word-break:break-all;font-size:15px;padding:10px;border-radius:10px;background:var(--sf,#f3f3f3);border:1px solid var(--ln,#ddd);user-select:all}
.muse-md .muse-c{display:block;width:100%;min-height:48px;margin-top:8px;font-size:17px}`;
document.head.appendChild(st);
})(window);
