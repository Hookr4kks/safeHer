/* ==========================================================================
   SafeHer — página CONTATOS DE EMERGÊNCIA
   ========================================================================== */
import {
  ICONE, state, criarTradutor, montarShell, atualizarConteudo, iniciarPagina,
  toast, uid, coresIniciais, iniciais, linkWhatsapp, escapeHtml, salvarContatosNuvem,
  mensagemEmergenciaWhatsapp, solicitarLocalizacao,
} from "../../layout.js";

const I18N_PAGINA = {
  pt: {
    contatosIntro:"Essas pessoas serão avisadas quando você acionar a emergência.",
    adicionar:"Adicionar",
    semContatosCard:"Você ainda não tem contatos cadastrados. Adicione alguém de confiança para começar.",
    modalNovoContato:"Novo contato de confiança",
    labelNome:"Nome",
    labelTelefone:"Telefone (com DDD)", placeholderTelefone:"+55 (49) 99999-9999",
    placeholderNomeContato:"Nome do contato",
    labelRelacao:"Relação",
    relFamilia:"Família", relAmizade:"Amizade", relTrabalho:"Trabalho", relVizinhanca:"Vizinhança", relOutro:"Outro",
    cancelar:"Cancelar", salvar:"Salvar",
    toastPreenchaNomeTelefone:"Preencha nome e telefone.",
    toastTelefoneInvalido:"Telefone inválido. Inclua DDI e DDD, só números (ex: 5511999998888).",
    toastContatoAdicionado:"Contato adicionado.",
    toastContatoRemovido:"Contato removido.",
    localAnexada:"A mensagem enviada por WhatsApp inclui a sua localização.",
    localNaoAnexada:"A localização não foi capturada. Autorize o acesso à localização para que ela vá junto na mensagem.",
  },
  en: {
    contatosIntro:"These people will be notified when you trigger the emergency alert.",
    adicionar:"Add",
    semContatosCard:"You don't have any contacts yet. Add someone you trust to get started.",
    modalNovoContato:"New trusted contact",
    labelNome:"Name",
    labelTelefone:"Phone (with area code)", placeholderTelefone:"+55 (49) 99999-9999",
    placeholderNomeContato:"Contact's name",
    labelRelacao:"Relationship",
    relFamilia:"Family", relAmizade:"Friendship", relTrabalho:"Work", relVizinhanca:"Neighborhood", relOutro:"Other",
    cancelar:"Cancel", salvar:"Save",
    toastPreenchaNomeTelefone:"Fill in name and phone.",
    toastTelefoneInvalido:"Invalid phone number. Include country and area code, numbers only (e.g. 5511999998888).",
    toastContatoAdicionado:"Contact added.",
    toastContatoRemovido:"Contact removed.",
    localAnexada:"The message sent via WhatsApp includes your location.",
    localNaoAnexada:"Your location wasn't captured. Allow location access so it goes along with the message.",
  },
  es: {
    contatosIntro:"Estas personas serán avisadas cuando actives la emergencia.",
    adicionar:"Agregar",
    semContatosCard:"Aún no tienes contactos registrados. Agrega a alguien de confianza para empezar.",
    modalNovoContato:"Nuevo contacto de confianza",
    labelNome:"Nombre",
    labelTelefone:"Teléfono (con código de área)", placeholderTelefone:"+55 (49) 99999-9999",
    placeholderNomeContato:"Nombre del contacto",
    labelRelacao:"Relación",
    relFamilia:"Familia", relAmizade:"Amistad", relTrabalho:"Trabajo", relVizinhanca:"Vecindad", relOutro:"Otro",
    cancelar:"Cancelar", salvar:"Guardar",
    toastPreenchaNomeTelefone:"Completa nombre y teléfono.",
    toastTelefoneInvalido:"Teléfono inválido. Incluye código de país y área, solo números (ej: 5511999998888).",
    toastContatoAdicionado:"Contacto agregado.",
    toastContatoRemovido:"Contacto eliminado.",
    localAnexada:"El mensaje enviado por WhatsApp incluye tu ubicación.",
    localNaoAnexada:"No se capturó tu ubicación. Permite el acceso a la ubicación para que vaya junto en el mensaje.",
  },
};
const t = criarTradutor(I18N_PAGINA);

/* Só os dígitos, já com o código do país: o link do WhatsApp (wa.me) só
   funciona com o número completo — 48999998888 vira 5548999998888. */
function normalizarTelefone(valor){
  const digitos = valor.replace(/\D/g,"");
  if(digitos.length === 10 || digitos.length === 11) return "55" + digitos;
  return digitos;
}
/* Máscara do campo de telefone enquanto a usuária digita:
   +55 (49) 99999-9999 (celular) ou +55 (49) 9999-9999 (fixo).
   O valor salvo continua sendo só dígitos (normalizarTelefone). */
function mascaraTelefone(valor){
  let d = valor.replace(/\D/g,"");
  if(valor.trim().startsWith("+55") || (d.startsWith("55") && d.length > 11)) d = d.slice(2);
  d = d.slice(0,11);
  if(!d) return "";
  if(d.length <= 2) return `+55 (${d}`;
  if(d.length <= 6) return `+55 (${d.slice(0,2)}) ${d.slice(2)}`;
  if(d.length <= 10) return `+55 (${d.slice(0,2)}) ${d.slice(2,6)}-${d.slice(6)}`;
  return `+55 (${d.slice(0,2)}) ${d.slice(2,7)}-${d.slice(7)}`;
}
/* Mesmo número, só para a usuária conferir se foi salvo certo. */
function telefoneExibicao(digitos){
  if(digitos.length === 13 && digitos.startsWith("55"))
    return `+55 (${digitos.slice(2,4)}) ${digitos.slice(4,9)}-${digitos.slice(9)}`;
  return `+${digitos}`;
}

function conteudoHtml(){
  const mensagem = mensagemEmergenciaWhatsapp();
  return `
  <div style="display:flex;flex-direction:column;gap:16px;max-width:640px;">
    <div style="display:flex;justify-content:space-between;align-items:center;">
      <div class="h-corpo">${t("contatosIntro")}</div>
      <button class="btn btn-primario btn-sm" onclick="window.__contatosAbrirModal()">${ICONE.mais}${t("adicionar")}</button>
    </div>
    <div class="h-legenda">${state.localizacaoAtual ? t("localAnexada") : t("localNaoAnexada")}</div>
    <div style="display:flex;flex-direction:column;gap:10px;">
      ${state.contatos.map(c=>`
        <div class="contato-row">
          <div class="avatar" style="background:${coresIniciais(c.nome)};">${iniciais(c.nome)}</div>
          <div style="flex:1;">
            <div class="h-corpo-forte" style="font-size:14.5px;">${escapeHtml(c.nome)}</div>
            <div class="h-legenda">${escapeHtml(c.parentesco)} · ${escapeHtml(telefoneExibicao(c.telefone))}</div>
          </div>
          <a class="btn btn-outline btn-sm" href="tel:${c.telefone}">${ICONE.telefone}</a>
          <a class="btn btn-outline btn-sm" href="${linkWhatsapp(c.telefone, mensagem)}" target="_blank">${ICONE.mensagem}</a>
          <button class="btn btn-outline btn-sm" onclick="window.__contatosRemover('${c.id}')">${ICONE.lixo}</button>
        </div>
      `).join("") || `<div class="card h-legenda">${t("semContatosCard")}</div>`}
    </div>
  </div>`;
}

function render(){ montarShell("contatos", t("navContatos"), conteudoHtml()); pedirLocalizacao(); }
function atualizar(){ atualizarConteudo(conteudoHtml()); }

/* A localização é anexada à mensagem de WhatsApp, então pedimos o acesso
   logo ao abrir a tela e re-renderizamos quando ela chega (ou falha). */
let pediuLocalizacao = false;
function pedirLocalizacao(){
  if(pediuLocalizacao || state.localizacaoAtual) return;
  pediuLocalizacao = true;
  solicitarLocalizacao(()=>atualizar(), ()=>atualizar());
}

function abrirModalContato(){
  const overlay = document.createElement('div');
  overlay.className = 'overlay';
  overlay.id = 'modalContato';
  overlay.innerHTML = `
    <div class="modal">
      <div class="h-sub" style="margin-bottom:16px;">${t("modalNovoContato")}</div>
      <div style="display:flex;flex-direction:column;gap:12px;">
        <div class="input-grp"><label>${t("labelNome")}</label><input id="ctNome" class="input-field" placeholder="${t("placeholderNomeContato")}"></div>
        <div class="input-grp"><label>${t("labelTelefone")}</label><input id="ctTelefone" class="input-field" placeholder="${t("placeholderTelefone")}"></div>
        <div class="input-grp"><label>${t("labelRelacao")}</label>
          <select id="ctRelacao" class="input-field">
            <option>${t("relFamilia")}</option><option>${t("relAmizade")}</option><option>${t("relTrabalho")}</option><option>${t("relVizinhanca")}</option><option>${t("relOutro")}</option>
          </select>
        </div>
      </div>
      <div style="display:flex;gap:10px;margin-top:20px;">
        <button class="btn btn-outline" style="flex:1;" onclick="window.__contatosFecharModal()">${t("cancelar")}</button>
        <button class="btn btn-primario" style="flex:1;" onclick="window.__contatosSalvar()">${t("salvar")}</button>
      </div>
    </div>`;
  document.body.appendChild(overlay);
  const campoTel = document.getElementById('ctTelefone');
  let telAnterior = "";
  campoTel.addEventListener('input', e=>{
    let novo = mascaraTelefone(campoTel.value);
    /* Apagando um símbolo (parêntese, traço) sem mudar os dígitos: remove o último dígito. */
    if(e.inputType === 'deleteContentBackward' && novo === telAnterior){
      novo = mascaraTelefone(novo.replace(/\D/g,'').slice(2,-1));
    }
    campoTel.value = novo;
    telAnterior = novo;
  });
}
function fecharModal(){ const m=document.getElementById('modalContato'); if(m) m.remove(); }
function salvarContato(){
  const nome = document.getElementById('ctNome').value.trim();
  const telefone = normalizarTelefone(document.getElementById('ctTelefone').value);
  const parentesco = document.getElementById('ctRelacao').value;
  if(!nome || !telefone){ toast(t("toastPreenchaNomeTelefone")); return; }
  if(telefone.length < 12){ toast(t("toastTelefoneInvalido")); return; }
  state.contatos.push({id:uid(), nome, telefone, parentesco});
  fecharModal();
  atualizar();
  salvarContatosNuvem();
  toast(t("toastContatoAdicionado"));
}
function removerContato(id){
  state.contatos = state.contatos.filter(c=>c.id!==id);
  atualizar();
  salvarContatosNuvem();
  toast(t("toastContatoRemovido"));
}
window.__contatosAbrirModal = abrirModalContato;
window.__contatosFecharModal = fecharModal;
window.__contatosSalvar = salvarContato;
window.__contatosRemover = removerContato;

iniciarPagina("contatos", { aoAutenticado: render, aoAtualizarContatos: atualizar });
