import {
  bandaSupervisao, classificar, formatarUmidade, gerarCurvaDia,
  gerarRelatorioTexto, pontoOrvalho, respostasParaCsv, resumoDia,
  resumirQuartos, rotuloPerfil, temperaturaDoAdc, umidadeDoAdc,
  validarQuarto, validarResposta,
} from "./core.js";
import { CENARIOS, CONTEXTO_INMET, LEITURA_DO_ALERTA } from "./dados.js";

const $ = (id) => document.getElementById(id);
const CHAVE_PERFIS = "ar-seco-no-quarto:quartos";
const CHAVE_RESPOSTAS = "ar-seco-no-quarto:respostas";

function lerLocal(chave, padrao) {
  try {
    const bruto = localStorage.getItem(chave);
    const valor = bruto ? JSON.parse(bruto) : padrao;
    return Array.isArray(valor) ? valor : padrao;
  } catch {
    return padrao;
  }
}
function gravarLocal(chave, valor) {
  try { localStorage.setItem(chave, JSON.stringify(valor)); } catch { /* navegador sem armazenamento: segue em memória */ }
}

let quartos = lerLocal(CHAVE_PERFIS, [
  { nome: "Quarto da criança", tipo: "quarto-crianca", umidadePct: 27, temperaturaC: 34, horasAbaixo: 6, leituraOk: true },
  { nome: "Quarto do avô", tipo: "quarto-idoso", umidadePct: 38, temperaturaC: 32, horasAbaixo: 4, leituraOk: true },
  { nome: "Sala da creche", tipo: "escola-creche", umidadePct: 55, temperaturaC: 27, horasAbaixo: 0, leituraOk: true },
]);
let respostas = lerLocal(CHAVE_RESPOSTAS, []);

function quartoEmEdicao() {
  const limiarBruto = $("limiar-critico").value.trim();
  return {
    nome: $("nome").value.trim(),
    tipo: $("tipo").value,
    umidadePct: Number($("umidade").value),
    temperaturaC: Number($("temperatura").value),
    horasAbaixo: Number($("horas").value),
    leituraOk: $("leitura").checked,
    ...(limiarBruto === "" ? {} : { limiarCritico: Number(limiarBruto) }),
  };
}

function mostrarErro(id, mensagens) {
  const el = $(id);
  if (!mensagens || mensagens.length === 0) { el.hidden = true; el.textContent = ""; return; }
  el.hidden = false;
  el.textContent = mensagens.join(" ");
}

function intensidadeDoQuarto(c) {
  if (c.estado === "critico") return "3";
  if (c.estado === "muito-seco" || c.estado === "sem-leitura") return "2";
  if (c.estado === "seco" || c.estado === "umido") return "1";
  return "0";
}

function atualizarResultado() {
  const quarto = quartoEmEdicao();
  $("umidade-saida").textContent = formatarUmidade(quarto.umidadePct);
  $("horas-saida").textContent = String(quarto.horasAbaixo);
  $("temperatura-saida").textContent = `${quarto.temperaturaC} graus`;
  $("numero-umidade").textContent = String(Math.round(quarto.umidadePct));
  const c = classificar(quarto);
  $("quarto").dataset.intensidade = intensidadeDoQuarto(c);
  const estado = $("estado");
  estado.textContent = c.rotulo;
  estado.dataset.estado = c.estado;
  $("acao").textContent = c.acao;
  const orvalho = pontoOrvalho(quarto.temperaturaC, quarto.umidadePct);
  $("margem").textContent = c.margemAteCritico === null
    ? "Sem leitura não há margem segura: confira o sensor e trate o quarto como seco."
    : (c.margemAteCritico === 0
      ? `A umidade alcançou o limiar crítico de ${formatarUmidade(c.limiares.critico)} deste perfil, com ${c.horasAbaixo} horas abaixo do limiar e confiança ${c.confianca}.`
      : `Faltam ${Math.round(c.margemAteCritico)} pontos de umidade para o limiar crítico de ${formatarUmidade(c.limiares.critico)} (atenção ${c.limiares.atencao}%, seco ${c.limiares.seco}%, com pelo menos ${c.limiares.horasMinimas} horas abaixo; confiança ${c.confianca}${orvalho === null ? "" : `; ponto de orvalho perto de ${String(orvalho).replace(".", ",")} graus`}).`);
  $("marca-critico").textContent = `crítico ${c.limiares.critico}%`;
  $("marca-seco").textContent = `seco ${c.limiares.seco}%`;
  $("marca-atencao").textContent = `atenção ${c.limiares.atencao}%`;
  const regua = $("regua-preenchida");
  regua.style.width = `${Math.min(100, c.umidadePct)}%`;
  regua.dataset.estado = c.estado;
  $("regua-marca-critico").textContent = `crítico ${c.limiares.critico}%`;
  const sinal = $("carimbo");
  $("sinal-texto").textContent = c.rotulo;
  sinal.dataset.estado = c.estado;
  sinal.setAttribute("aria-busy", "false");
  atualizarCurva();
}

function atualizarCurva() {
  const minima = Number($("minima-tarde").value);
  $("minima-saida").textContent = formatarUmidade(minima);
  const curva = gerarCurvaDia(minima);
  const caixa = $("curva-barras");
  caixa.replaceChildren();
  for (const ponto of curva) {
    const barra = document.createElement("span");
    barra.className = "barra-curva";
    barra.style.height = `${Math.max(4, ponto.umidadePct)}%`;
    barra.dataset.seca = ponto.umidadePct <= 30 ? "sim" : "nao";
    barra.title = `${ponto.hora}h: ${ponto.umidadePct}%`;
    caixa.append(barra);
  }
  const resumo = resumoDia(curva, $("tipo").value);
  $("resultado-curva").textContent =
    `Mínima de ${formatarUmidade(resumo.umidadeMinima)} às ${resumo.horaDaMinima}h; ` +
    `${resumo.horasAbaixoAtencao} horas abaixo da atenção (${resumo.limiares.atencao}%), ` +
    `${resumo.horasAbaixoSeco} abaixo do seco (${resumo.limiares.seco}%) e ` +
    `${resumo.horasAbaixoCritico} abaixo do crítico (${resumo.limiares.critico}%) para ${rotuloPerfil($("tipo").value)}.`;
}

function renderizarQuartos() {
  const lista = $("lista-quartos");
  lista.replaceChildren();
  const resumo = resumirQuartos(quartos);
  $("resumo").textContent = quartos.length === 0
    ? "Nenhum quarto ainda."
    : `${resumo.total} quarto(s): ${resumo.confortavel} confortável, ${resumo.umido} úmido, ${resumo.seco} seco, ${resumo.muitoSeco} muito seco, ${resumo.critico} crítico, ${resumo.semLeitura} sem leitura.`;
  $("vazio-quartos").hidden = quartos.length > 0;
  quartos.forEach((quarto, indice) => {
    const c = classificar(quarto);
    const li = document.createElement("li");
    const nome = document.createElement("strong");
    nome.textContent = quarto.nome;
    const detalhe = document.createElement("span");
    detalhe.textContent = `${rotuloPerfil(quarto.tipo)}: umidade de ${formatarUmidade(c.umidadePct)}, ${c.horasAbaixo} horas abaixo do limiar, ${Math.round(c.temperaturaC)} graus`;
    const etiqueta = document.createElement("span");
    etiqueta.className = "etiqueta";
    etiqueta.dataset.estado = c.estado;
    etiqueta.textContent = c.rotulo;
    const remover = document.createElement("button");
    remover.type = "button";
    remover.className = "secundario";
    remover.textContent = "Remover";
    remover.setAttribute("aria-label", `Remover ${quarto.nome}`);
    remover.addEventListener("click", () => {
      quartos = quartos.filter((_, i) => i !== indice);
      gravarLocal(CHAVE_PERFIS, quartos);
      renderizarQuartos();
    });
    li.append(nome, detalhe, etiqueta, remover);
    lista.append(li);
  });
  const select = $("resp-quarto");
  select.replaceChildren();
  quartos.forEach((quarto, indice) => {
    const opcao = document.createElement("option");
    opcao.value = String(indice);
    opcao.textContent = quarto.nome;
    select.append(opcao);
  });
  $("form-resposta").querySelector("button[type=submit]").disabled = quartos.length === 0;
}

function renderizarRespostas() {
  const lista = $("lista-respostas");
  lista.replaceChildren();
  $("vazio-resp").hidden = respostas.length > 0;
  for (const registro of [...respostas].reverse()) {
    const li = document.createElement("li");
    const quando = new Date(registro.quando);
    const texto = document.createElement("span");
    texto.textContent = `${quando.toLocaleString("pt-BR")}: ${registro.quartoNome} (${rotuloPerfil(registro.tipo)}): ${(registro.acoes ?? []).join(", ")}; umidade mínima de ${formatarUmidade(registro.umidadeMinima)}, ${registro.horasAbaixo ?? 0} horas abaixo do limiar`;
    li.append(texto);
    lista.append(li);
  }
}

function baixar(nomeArquivo, conteudo, tipo) {
  const blob = new Blob([conteudo], { type: tipo });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nomeArquivo;
  a.click();
  URL.revokeObjectURL(url);
}

function atualizarCalibracao() {
  const leitura = Number($("leitura-adc").value);
  $("leitura-saida").textContent = String(leitura);
  const banda = bandaSupervisao(leitura);
  const umidade = umidadeDoAdc(leitura);
  $("resultado-supervisao").textContent = banda === "falha"
    ? `Leitura ${leitura} fora da banda íntegra: curto, cabo rompido ou sensor desconectado. Isso é sem leitura, nunca ar confortável.`
    : `Leitura ${leitura} na banda íntegra: circuito ok, umidade de ${formatarUmidade(Math.round(umidade))}.`;
  const tempAdc = Number($("temp-adc").value);
  $("temp-saida").textContent = String(tempAdc);
  const temperatura = temperaturaDoAdc(tempAdc, Number($("adc-20").value), Number($("adc-35").value));
  $("resultado-calibracao").textContent = temperatura === null
    ? "Calibração inválida: confira o ADC a 20 e a 35 graus, com pelo menos 100 contagens entre eles."
    : `Termistor em ${tempAdc} no ADC, com a calibração informada, dá perto de ${String(temperatura).replace(".", ",")} graus.`;
}

function renderizarContexto() {
  const caixa = $("contexto-inmet");
  const titulo = document.createElement("h3");
  titulo.textContent = CONTEXTO_INMET.titulo;
  const ul = document.createElement("ul");
  for (const fato of CONTEXTO_INMET.fatos) {
    const li = document.createElement("li");
    li.textContent = fato;
    ul.append(li);
  }
  const fonte = document.createElement("p");
  fonte.className = "fonte";
  const link = document.createElement("a");
  link.href = CONTEXTO_INMET.url;
  link.textContent = "Alertas do INMET";
  fonte.append(
    document.createTextNode(`Fonte: ${CONTEXTO_INMET.fonte}, publicado em 31/12/2026. Contexto datado, válido até 31/01/2027, não é dado em tempo real. `),
    link,
  );
  caixa.append(titulo, ul, fonte);

  const alerta = $("contexto-alerta");
  const tituloAlerta = document.createElement("h3");
  tituloAlerta.textContent = "O que o aviso oficial pede";
  const texto = document.createElement("p");
  texto.textContent = LEITURA_DO_ALERTA.texto;
  const fonteAlerta = document.createElement("p");
  fonteAlerta.className = "fonte";
  const linkInmet = document.createElement("a");
  linkInmet.href = LEITURA_DO_ALERTA.url;
  linkInmet.textContent = "INMET";
  fonteAlerta.append(document.createTextNode("Fonte conferida em 31/12/2026: "), linkInmet, document.createTextNode("."));
  alerta.append(tituloAlerta, texto, fonteAlerta);
}

for (const botao of document.querySelectorAll("[data-cenario]")) {
  botao.addEventListener("click", () => {
    const cenario = CENARIOS.find((c) => c.id === botao.dataset.cenario);
    if (!cenario) return;
    for (const b of document.querySelectorAll("[data-cenario]")) b.setAttribute("aria-pressed", String(b === botao));
    $("tipo").value = cenario.tipo;
    $("umidade").value = String(cenario.umidadePct);
    $("temperatura").value = String(cenario.temperaturaC);
    $("horas").value = String(cenario.horasAbaixo);
    $("leitura").checked = cenario.leituraOk;
    $("resp-minima").value = String(cenario.umidadePct);
    $("resp-horas").value = String(cenario.horasAbaixo);
    atualizarResultado();
  });
}
for (const id of ["nome", "tipo", "umidade", "temperatura", "horas", "limiar-critico", "leitura"]) {
  $(id).addEventListener("input", atualizarResultado);
  $(id).addEventListener("change", atualizarResultado);
}
$("minima-tarde").addEventListener("input", atualizarCurva);

$("form-quarto").addEventListener("submit", (evento) => {
  evento.preventDefault();
  const quarto = quartoEmEdicao();
  const validacao = validarQuarto(quarto);
  mostrarErro("erro-form", validacao.erros);
  if (!validacao.ok) return;
  quartos = [...quartos, { ...quarto, nome: validacao.nome }];
  gravarLocal(CHAVE_PERFIS, quartos);
  renderizarQuartos();
});

$("limpar-quartos").addEventListener("click", () => {
  quartos = [];
  gravarLocal(CHAVE_PERFIS, quartos);
  renderizarQuartos();
});

$("form-resposta").addEventListener("submit", (evento) => {
  evento.preventDefault();
  $("sucesso-resp").hidden = true;
  const indice = Number($("resp-quarto").value);
  const quarto = quartos[indice];
  if (!quarto) { mostrarErro("erro-resp", ["Adicione um quarto antes de registrar a resposta."]); return; }
  const acoes = [...document.querySelectorAll("input[name=acao-resp]:checked")].map((i) => i.value);
  const registro = {
    quando: new Date().toISOString(),
    quartoNome: quarto.nome,
    tipo: quarto.tipo,
    acoes,
    umidadeMinima: Number($("resp-minima").value),
    horasAbaixo: Number($("resp-horas").value),
  };
  const validacao = validarResposta(registro);
  mostrarErro("erro-resp", validacao.erros);
  if (!validacao.ok) return;
  respostas = [...respostas, registro];
  gravarLocal(CHAVE_RESPOSTAS, respostas);
  renderizarRespostas();
  const sucesso = $("sucesso-resp");
  sucesso.hidden = false;
  sucesso.textContent = `Resposta de ${quarto.nome} registrada com umidade mínima de ${formatarUmidade(registro.umidadeMinima)}. Quem dorme ali foi conferido: a próxima tarde encontra água e umidificador prontos.`;
});

$("exportar-csv").addEventListener("click", () => baixar("ar-seco-no-quarto-respostas.csv", respostasParaCsv(respostas), "text/csv;charset=utf-8"));
$("exportar-json").addEventListener("click", () => baixar("ar-seco-no-quarto.json", JSON.stringify({ quartos, respostas }, null, 2) + "\n", "application/json"));
$("exportar-txt").addEventListener("click", () => baixar("ar-seco-no-quarto-relatorio.txt", gerarRelatorioTexto(quartos, respostas, new Date().toISOString()), "text/plain;charset=utf-8"));
$("limpar-historico").addEventListener("click", () => {
  respostas = [];
  gravarLocal(CHAVE_RESPOSTAS, respostas);
  renderizarRespostas();
});
for (const id of ["leitura-adc", "temp-adc", "adc-20", "adc-35"]) $(id).addEventListener("input", atualizarCalibracao);

atualizarResultado();
renderizarQuartos();
renderizarRespostas();
atualizarCalibracao();
renderizarContexto();

if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  navigator.serviceWorker.register("sw.js").catch(() => { /* offline é opcional */ });
}
