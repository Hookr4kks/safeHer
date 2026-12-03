/* ==========================================================================
   SafeHer — página CHATBOT
   Funcionamento:
   1) Regras locais: normaliza o texto (sem acento, minúsculas), procura
      palavras-chave por palavra inteira (com tolerância a 1 erro de digitação).
   2) Se nenhuma regra reconhecer a pergunta, pede para a IA (API_URL) apenas
      CLASSIFICAR a intenção. A resposta exibida é sempre uma das respostas
      prontas abaixo — a IA nunca escreve o texto mostrado à usuária.
   ========================================================================== */
import {
  state, criarTradutor, montarShell, atualizarConteudo, iniciarPagina, escapeHtml, attrJs,
} from "../../layout.js";

/* URL da função serverless (ver api/chat.js). Exemplo:
   "https://SEU-PROJETO.vercel.app/api/chat"
   Deixe vazio para usar somente as regras locais. */
const API_URL = "https://safehertest.vercel.app/api/chat";

const I18N_PAGINA = {
  pt: {
    chatPlaceholder:"Escreva algo…", chatEnviar:"Enviar",
    chipMedo:"Estou com medo", chipDenunciar:"Como denunciar?", chipUrgente:"Ajuda urgente",
    chipDireitos:"Quais são meus direitos?", chipTipos:"Tipos de violência",
    avisoChat:"Este chatbot oferece apoio e orientação inicial, mas não substitui atendimento humano especializado.",
    chatMensagemInicial:"Oi, eu sou a assistente do SafeHer. Este espaço é seu, sigiloso e sem julgamentos. Como você está agora?",
  },
  en: {
    chatPlaceholder:"Type something…", chatEnviar:"Send",
    chipMedo:"I'm scared", chipDenunciar:"How do I report it?", chipUrgente:"Urgent help",
    chipDireitos:"What are my rights?", chipTipos:"Types of violence",
    avisoChat:"This chatbot offers initial support and guidance, but it doesn't replace specialized human care.",
    chatMensagemInicial:"Hi, I'm the SafeHer assistant. This space is yours, confidential and judgment-free. How are you doing right now?",
  },
  es: {
    chatPlaceholder:"Escribe algo…", chatEnviar:"Enviar",
    chipMedo:"Tengo miedo", chipDenunciar:"¿Cómo denunciar?", chipUrgente:"Ayuda urgente",
    chipDireitos:"¿Cuáles son mis derechos?", chipTipos:"Tipos de violencia",
    avisoChat:"Este chatbot ofrece apoyo y orientación inicial, pero no sustituye la atención humana especializada.",
    chatMensagemInicial:"Hola, soy la asistente de SafeHer. Este espacio es tuyo, confidencial y sin juicios. ¿Cómo estás ahora?",
  },
};
const t = criarTradutor(I18N_PAGINA);

/* ---------- Intenções e palavras-chave (SEM acentos, minúsculas) ----------
   "palavra*" = qualquer palavra que COMECE assim (ex.: "direito*" pega "direitos").
   risco tem prioridade; saudacao só vale se nada mais for reconhecido.        */
const INTENCOES = [
  { id:"risco", prioridade:true, chaves:{
    pt:["medo","perigo","socorro","ajuda urgente","urgente","risco","emergencia","ameaca*","me bate","me bateu","me bater","agredi*","apanh*","me matar","vai me matar","preciso de ajuda","sofro violencia","sofrendo violencia","sou vitima","fugir"],
    en:["afraid","scared","fear","danger","help me","urgent","at risk","risk","emergency","threat*","hits me","hit me","beats me","beat me","kill me","need help","i am a victim","escape"],
    es:["miedo","peligro","socorro","ayuda urgente","urgente","riesgo","emergencia","amenaza*","me pega","me pegó","me golpea","me va a matar","matarme","necesito ayuda","sufro violencia","soy victima","huir"],
  }},
  { id:"direitos", chaves:{
    pt:["direito*","maria da penha","medida protetiva","medidas protetivas","protetiva*","protecao","lei","legislacao","defensoria"],
    en:["right*","law","laws","legal","protection","protective order","legislation"],
    es:["derecho*","ley","leyes","legislacion","proteccion","orden de proteccion"],
  }},
  { id:"tipos", chaves:{
    pt:["tipo*","tipos de violencia","formas","violencia","fisica","psicologica","sexual","patrimonial","moral","abuso"],
    en:["types","type","kinds","forms","violence","abuse","physical","psychological","sexual","financial","economic","moral"],
    es:["tipo*","tipos de violencia","formas","violencia","fisica","psicologica","sexual","patrimonial","moral","abuso"],
  }},
  { id:"denunciar", chaves:{
    pt:["denunci*","boletim","delegacia","ocorrencia","180","queixa","registrar"],
    en:["report*","police station","file a report","complaint","hotline"],
    es:["denunci*","comisaria","boleta","queja","linea 180","registrar"],
  }},
  { id:"controle", chaves:{
    pt:["control*","ciume*","ciumento*","isolad*","isolament*","proibe*","vigia*","possessiv*","nao deixa"],
    en:["control*","jealous*","isolat*","possessive","won t let me","forbids","monitors"],
    es:["control*","celos","celoso*","aislad*","aislamiento","posesiv*","no me deja","prohibe"],
  }},
  { id:"emocional", chaves:{
    pt:["ansios*","ansiedade","triste*","sozinha","exaust*","cansada","chorando","deprimid*","desanimad*","angustia*","nao aguento","culpa"],
    en:["anxious","anxiety","sad","alone","exhausted","tired","crying","depressed","hopeless","can t take"],
    es:["ansios*","ansiedad","triste*","sola","exhaust*","cansada","llorando","deprimid*","angustia*","no aguanto"],
  }},
  { id:"agradecimento", chaves:{
    pt:["obrigad*","valeu","agradec*"],
    en:["thanks","thank*"],
    es:["gracias","agradezco"],
  }},
  { id:"saudacao", fraca:true, chaves:{
    pt:["oi","ola","bom dia","boa tarde","boa noite","e ai","tudo bem"],
    en:["hi","hello","hey","good morning","good afternoon","good evening"],
    es:["hola","buenos dias","buenas tardes","buenas noches"],
  }},
];

/* ---------- Respostas prontas ---------- */
const RESPOSTAS = {
  saudacao: {
    pt:"Oi, eu estou aqui com você. Pode me contar em poucas palavras o que está sentindo ou precisando agora?",
    en:"Hi, I'm here with you. Can you tell me in a few words what you're feeling or need right now?",
    es:"Hola, estoy aquí contigo. ¿Puedes contarme en pocas palabras qué sientes o necesitas ahora?",
  },
  risco: {
    pt:"Sinto muito que você esteja passando por isso. Se o perigo é imediato, ligue 190 (Polícia Militar) agora. Você também pode ligar 180 (Central de Atendimento à Mulher), gratuito e 24h. Quer que eu abra o botão de emergência para avisar seus contatos de confiança?",
    en:"I'm sorry you're going through this. If the danger is immediate, call 190 (Military Police) now. You can also call 180 (Women's Support Hotline), free and available 24h. Would you like me to open the emergency button to notify your trusted contacts?",
    es:"Siento mucho que estés pasando por esto. Si el peligro es inmediato, llama al 190 (Policía Militar) ahora. También puedes llamar al 180 (Central de Atención a la Mujer), gratuito y 24h. ¿Quieres que abra el botón de emergencia para avisar a tus contactos de confianza?",
  },
  direitos: {
    pt:"Toda mulher tem direito a viver sem violência. A Lei Maria da Penha (Lei 11.340/2006) protege contra a violência doméstica e familiar: você pode solicitar medidas protetivas de urgência (como o afastamento do agressor), ser atendida pela Defensoria Pública gratuitamente e registrar denúncia em qualquer delegacia. Para orientação sigilosa, ligue 180.",
    en:"Every woman has the right to live free from violence. Brazil's Maria da Penha Law (Law 11.340/2006) protects against domestic and family violence: you can request urgent protective measures (such as keeping the aggressor away), get free legal help from the Public Defender's Office, and file a report at any police station. For confidential guidance, call 180.",
    es:"Toda mujer tiene derecho a vivir sin violencia. La Ley Maria da Penha (Ley 11.340/2006) protege contra la violencia doméstica y familiar: puedes solicitar medidas de protección urgentes (como el alejamiento del agresor), recibir atención gratuita de la Defensoría Pública y presentar una denuncia en cualquier comisaría. Para orientación confidencial, llama al 180.",
  },
  tipos: {
    pt:"A Lei Maria da Penha reconhece cinco formas de violência contra a mulher: física (agressões, empurrões, qualquer dano ao corpo), psicológica (humilhação, ameaças, controle, isolamento), sexual (forçar relação ou atos sem consentimento), patrimonial (destruir, reter ou controlar documentos, bens e dinheiro) e moral (calúnia, difamação e injúria). Se você reconhece alguma dessas situações, a Central 180 pode orientar, de forma gratuita e sigilosa.",
    en:"Brazil's Maria da Penha Law recognizes five forms of violence against women: physical (assaults, shoving, any bodily harm), psychological (humiliation, threats, control, isolation), sexual (forcing sex or acts without consent), patrimonial (destroying, withholding or controlling documents, belongings and money) and moral (slander, defamation and insults). If you recognize any of these situations, the 180 hotline can guide you, free and confidentially.",
    es:"La Ley Maria da Penha reconoce cinco formas de violencia contra la mujer: física (agresiones, empujones, cualquier daño al cuerpo), psicológica (humillación, amenazas, control, aislamiento), sexual (forzar relaciones o actos sin consentimiento), patrimonial (destruir, retener o controlar documentos, bienes y dinero) y moral (calumnia, difamación e injuria). Si reconoces alguna de estas situaciones, la Línea 180 puede orientarte, de forma gratuita y confidencial.",
  },
  denunciar: {
    pt:"Você pode denunciar pela Central 180 (ligação gratuita, 24h) ou pelo 190 (Polícia Militar). Também é possível registrar boletim de ocorrência em qualquer delegacia, de preferência uma Delegacia da Mulher. Quer que eu te leve para o Mapa de Apoio?",
    en:"You can report through the Women's Support Hotline 180 (free, 24h) or the Police 190. You can also file a police report at any station, preferably a Women's Police Station. Want me to take you to the Support Map?",
    es:"Puedes denunciar a través de la Línea 180 (llamada gratuita, 24h) o la Policía 190. También puedes presentar una denuncia en cualquier comisaría, preferiblemente una Comisaría de la Mujer. ¿Quieres que te lleve al Mapa de Apoyo?",
  },
  controle: {
    pt:"O controle excessivo e o isolamento de amigos e família são sinais de alerta importantes. Isso não é sua culpa. Você pode fazer o teste interativo para entender melhor o padrão que está vivendo.",
    en:"Excessive control and isolation from friends and family are important warning signs. This isn't your fault. You can take the interactive test to better understand the pattern you're experiencing.",
    es:"El control excesivo y el aislamiento de amigos y familia son señales de alerta importantes. Esto no es tu culpa. Puedes hacer el test interactivo para entender mejor el patrón que estás viviendo.",
  },
  emocional: {
    pt:"Seu sentimento é válido e você não precisa passar por isso sozinha. Se quiser conversa humana e sigilosa agora, a Central 180 tem atendimento 24h. Estou aqui para te ouvir também.",
    en:"What you're feeling is valid and you don't have to go through this alone. If you'd like a confidential human conversation right now, the 180 line is available 24h. I'm here to listen too.",
    es:"Lo que sientes es válido y no tienes que pasar por esto sola. Si quieres una conversación humana y confidencial ahora, la Línea 180 atiende 24h. Yo también estoy aquí para escucharte.",
  },
  agradecimento: {
    pt:"Estou por aqui sempre que precisar. Cuide-se.",
    en:"I'm here whenever you need. Take care of yourself.",
    es:"Estoy aquí siempre que lo necesites. Cuídate.",
  },
  padrao: {
    pt:"Não tenho certeza se entendi. Posso te explicar seus direitos, os tipos de violência, como denunciar, ou mostrar os contatos de emergência (190 e 180). É só escolher uma opção ou escrever de outro jeito.",
    en:"I'm not sure I understood. I can explain your rights, the types of violence, how to report, or show the emergency contacts (190 and 180). Pick an option or try rephrasing.",
    es:"No estoy segura de haber entendido. Puedo explicarte tus derechos, los tipos de violencia, cómo denunciar o mostrarte los contactos de emergencia (190 y 180). Elige una opción o escríbelo de otra forma.",
  },
};

/* ---------- Reconhecimento por regras ---------- */
function normalizar(s){
  return String(s).toLowerCase()
    .normalize("NFD").replace(/[\u0300-\u036f]/g,"")
    .replace(/[^a-z0-9\s]/g," ").replace(/\s+/g," ").trim();
}
function distancia(a, b){
  const m = a.length, n = b.length;
  let prev = Array.from({length:n+1}, (_,j)=>j);
  for(let i=1;i<=m;i++){
    const cur = [i];
    for(let j=1;j<=n;j++){
      cur[j] = Math.min(prev[j]+1, cur[j-1]+1, prev[j-1]+(a[i-1]===b[j-1]?0:1));
    }
    prev = cur;
  }
  return prev[n];
}
function pontuar(textoNorm, tokens, chaves){
  let pts = 0;
  for(const ch of chaves){
    const prefixo = ch.endsWith("*");
    const k = normalizar(prefixo ? ch.slice(0,-1) : ch);
    if(k.includes(" ")){
      if((" "+textoNorm+" ").includes(" "+k+" ")) pts += 2;
      continue;
    }
    for(const tk of tokens){
      if(prefixo ? tk.startsWith(k) : tk === k){ pts += 2; break; }
      // tolerância a 1 erro de digitação em palavras longas (ex.: "denuncair")
      if(!prefixo && k.length >= 6 && tk.length >= 5 && distancia(tk, k) <= 1){ pts += 1; break; }
    }
  }
  return pts;
}
function reconhecerIntencao(texto){
  const norm = normalizar(texto);
  const tokens = norm.split(" ").filter(Boolean);
  const pontos = INTENCOES.map(it => ({ it, pts: pontuar(norm, tokens, it.chaves[state.idioma] || it.chaves.pt) }));
  const risco = pontos.find(p => p.it.prioridade && p.pts > 0);
  if(risco) return risco.it.id;
  let melhor = null;
  for(const p of pontos){
    if(p.pts <= 0 || p.it.fraca) continue;
    if(!melhor || p.pts > melhor.pts) melhor = p;
  }
  if(melhor) return melhor.it.id;
  const saud = pontos.find(p => p.it.fraca && p.pts > 0);
  return saud ? saud.it.id : null;
}

/* ---------- IA: só classifica, a resposta continua sendo uma das prontas ---------- */
async function classificarComIA(texto){
  if(!API_URL) return null;
  const ctl = new AbortController();
  const timer = setTimeout(()=>ctl.abort(), 8000);
  try{
    const r = await fetch(API_URL, {
      method:"POST",
      headers:{ "Content-Type":"application/json" },
      body: JSON.stringify({ texto, idioma: state.idioma }),
      signal: ctl.signal,
    });
    if(!r.ok) return null;
    const d = await r.json();
    return RESPOSTAS[d.intent] && d.intent !== "padrao" ? d.intent : null;
  }catch(e){
    return null;
  }finally{
    clearTimeout(timer);
  }
}

let chat = [{de:"bot", texto:t("chatMensagemInicial")}];
let aguardando = false;

function conteudoHtml(){
  return `
  <div style="display:flex;flex-direction:column;gap:14px;max-width:640px;">
    <div class="card">
      <div id="chatScroll" class="chat-scroll">
        ${chat.map(m=>`<div class="bolha ${m.de==='bot'?'bot':'user'}">${escapeHtml(m.texto)}</div>`).join("")}
      </div>
      <div style="display:flex;gap:8px;margin-top:8px;flex-wrap:wrap;">
        <div class="chip" onclick="window.__chatRapida(${attrJs(t("chipDireitos"))})">${t("chipDireitos")}</div>
        <div class="chip" onclick="window.__chatRapida(${attrJs(t("chipTipos"))})">${t("chipTipos")}</div>
        <div class="chip" onclick="window.__chatRapida(${attrJs(t("chipDenunciar"))})">${t("chipDenunciar")}</div>
        <div class="chip" onclick="window.__chatRapida(${attrJs(t("chipMedo"))})">${t("chipMedo")}</div>
        <div class="chip" onclick="window.__chatRapida(${attrJs(t("chipUrgente"))})">${t("chipUrgente")}</div>
      </div>
      <div style="display:flex;gap:10px;margin-top:14px;">
        <input id="chatInput" class="input-field" placeholder="${t("chatPlaceholder")}" onkeydown="if(event.key==='Enter') window.__chatEnviar();">
        <button class="btn btn-primario" onclick="window.__chatEnviar()">${t("chatEnviar")}</button>
      </div>
    </div>
    <div class="h-legenda">${t("avisoChat")}</div>
  </div>`;
}

function render(){ montarShell("chatbot", t("navChat"), conteudoHtml()); rolarParaFim(); }
function atualizar(){ atualizarConteudo(conteudoHtml()); rolarParaFim(); }
function rolarParaFim(){
  const chatEl = document.getElementById('chatScroll');
  if(chatEl) chatEl.scrollTop = chatEl.scrollHeight;
}

function enviarMsgRapida(txt){ document.getElementById('chatInput').value = txt; enviarMsg(); }
async function enviarMsg(){
  if(aguardando) return;
  const input = document.getElementById('chatInput');
  const texto = input.value.trim();
  if(!texto) return;
  aguardando = true;
  chat.push({de:"user", texto});
  atualizar();

  let intent = reconhecerIntencao(texto);
  if(!intent) intent = await classificarComIA(texto);
  const resposta = RESPOSTAS[intent || "padrao"][state.idioma];

  setTimeout(()=>{
    chat.push({de:"bot", texto:resposta});
    aguardando = false;
    atualizar();
  }, intent ? 400 : 0);
}
window.__chatRapida = enviarMsgRapida;
window.__chatEnviar = enviarMsg;

iniciarPagina("chatbot", { aoAutenticado: render });
