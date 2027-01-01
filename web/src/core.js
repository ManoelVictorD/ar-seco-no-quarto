// Ar Seco no Quarto: núcleo de regras puro, testável, sem DOM.
// O aviso regional de baixa umidade cobre vários estados; o ar que
// seca dentro do quarto, à tarde e à noite, é o que este núcleo
// percebe. Dois sinais cruzados: a umidade relativa do quarto, em %,
// e as horas seguidas abaixo do limiar, com a temperatura como
// contexto. Queda isolada pode ser ar-condicionado ligado: seco por
// pouco tempo não é o mesmo que quarto seco o dia inteiro. Limiares
// são parâmetros educativos ajustáveis por perfil, não recomendação
// médica. Fonte do aviso em dados.js (INMET, 31/12/2026).

// Limiares padrão por perfil, em umidade relativa %: atencao
// (preparar), seco (agir), critico (agir agora). Quanto mais
// vulnerável quem dorme ali, mais cedo o aviso chega, ou seja,
// limiar mais alto. horasMinimas é a persistência exigida.
export const PERFIS = Object.freeze({
  "quarto-crianca": Object.freeze({ rotulo: "Quarto de criança", atencao: 45, seco: 35, critico: 25, horasMinimas: 3 }),
  "quarto-idoso": Object.freeze({ rotulo: "Quarto de idoso", atencao: 45, seco: 35, critico: 25, horasMinimas: 3 }),
  "doenca-respiratoria": Object.freeze({ rotulo: "Pessoa com doença respiratória", atencao: 50, seco: 40, critico: 30, horasMinimas: 2 }),
  "casa-de-repouso": Object.freeze({ rotulo: "Casa de repouso", atencao: 45, seco: 35, critico: 25, horasMinimas: 2 }),
  "escola-creche": Object.freeze({ rotulo: "Escola ou creche", atencao: 42, seco: 32, critico: 22, horasMinimas: 3 }),
  outro: Object.freeze({ rotulo: "Outro quarto da casa", atencao: 40, seco: 30, critico: 20, horasMinimas: 3 }),
});

export const TIPOS_PERFIL = Object.freeze(Object.keys(PERFIS));

export function rotuloPerfil(tipo) {
  return (PERFIS[tipo] ?? PERFIS.outro).rotulo;
}

function numeroFinito(valor, padrao) {
  const n = typeof valor === "number" ? valor : Number(valor);
  return Number.isFinite(n) ? n : padrao;
}

export function normalizarUmidade(umidadePct) {
  const n = numeroFinito(umidadePct, 0);
  if (n < 0) return 0;
  if (n > 100) return 100;
  return n;
}

export function normalizarTemperatura(temperaturaC) {
  const n = numeroFinito(temperaturaC, 25);
  if (n < -20) return -20;
  if (n > 60) return 60;
  return n;
}

export function normalizarHoras(horas) {
  const n = numeroFinito(horas, 0);
  if (n < 0) return 0;
  if (n > 600) return 600;
  return Math.trunc(n);
}

/**
 * Limiares efetivos: padrão do perfil, ou derivados de um limiar
 * crítico próprio informado por quem cuida (seco é crítico mais 10,
 * atenção é crítico mais 20, sempre dentro de 5 a 90).
 */
export function limiaresDe(tipo, limiarCriticoProprio) {
  const padrao = PERFIS[tipo] ?? PERFIS.outro;
  const critico = numeroFinito(limiarCriticoProprio, Number.NaN);
  if (!Number.isFinite(critico) || critico < 5 || critico > 60) {
    return {
      atencao: padrao.atencao, seco: padrao.seco, critico: padrao.critico,
      horasMinimas: padrao.horasMinimas, proprio: false,
    };
  }
  return {
    atencao: Math.min(90, critico + 20),
    seco: Math.min(80, critico + 10),
    critico,
    horasMinimas: padrao.horasMinimas,
    proprio: true,
  };
}

/**
 * Classifica o ar do quarto agora para um perfil protegido.
 * @param {{tipo?:string, umidadePct:number, temperaturaC?:number,
 *          horasAbaixo?:number, leituraOk?:boolean,
 *          limiarCritico?:number}} entrada
 */
export function classificar(entrada) {
  const limiares = limiaresDe(entrada?.tipo, entrada?.limiarCritico);
  const umidadePct = normalizarUmidade(entrada?.umidadePct);
  const temperaturaC = normalizarTemperatura(entrada?.temperaturaC);
  const horas = normalizarHoras(entrada?.horasAbaixo);
  const margemAteCritico = Math.max(0, umidadePct - limiares.critico);
  const base = { umidadePct, temperaturaC, horasAbaixo: horas, limiares };
  if (entrada?.leituraOk === false) {
    return {
      ...base,
      estado: "sem-leitura",
      rotulo: "Sem leitura do sensor do quarto",
      acao: "Confira cabo, alimentação e a fixação do sensor de umidade e temperatura. Sem leitura não é ar bom: trate o quarto como seco até a leitura voltar.",
      margemAteCritico: null,
      confianca: "nenhuma",
      severidade: 2,
    };
  }
  const persistente = horas >= limiares.horasMinimas;
  const confianca = temperaturaC >= 30 ? "alta" : "media";
  if (umidadePct <= limiares.critico && persistente) {
    return {
      ...base,
      estado: "critico",
      rotulo: "Ar crítico no quarto: aja agora",
      acao: "Umidade no piso por horas: ligue o umidificador com água limpa, ofereça água, molhe uma toalha no quarto e confira quem dorme ali. Tosse, sangramento no nariz ou falta de ar pedem atendimento de saúde, não espera.",
      margemAteCritico: 0,
      confianca,
      severidade: 3,
    };
  }
  if (umidadePct <= limiares.seco && persistente) {
    return {
      ...base,
      estado: "muito-seco",
      rotulo: "Quarto muito seco por horas",
      acao: "Ar seco persistente: umidificador ou bacia de água no quarto, água para beber por perto e janela fechada no horário mais seco da tarde. Acompanhe a curva até a umidade subir.",
      margemAteCritico,
      confianca,
      severidade: 2,
    };
  }
  if (umidadePct <= limiares.atencao && horas >= 2) {
    return {
      ...base,
      estado: "seco",
      rotulo: "Ar seco se instalando",
      acao: "Prepare o quarto: água na cabeceira, umidificador a mão e menos ar-condicionado direto em quem dorme. Seco repetido à tarde costuma piorar à noite.",
      margemAteCritico,
      confianca,
      severidade: 1,
    };
  }
  if (umidadePct <= limiares.seco && !persistente) {
    return {
      ...base,
      estado: "seco",
      rotulo: "Queda seca isolada",
      acao: "Uma queda sozinha pode ser ar-condicionado ou porta aberta para o ar da tarde. Acompanhe: se ficar abaixo do limiar por horas, vira quarto muito seco.",
      margemAteCritico,
      confianca,
      severidade: 1,
    };
  }
  if (umidadePct >= 70) {
    return {
      ...base,
      estado: "umido",
      rotulo: "Ar úmido no quarto",
      acao: "Umidade alta: desligue o umidificador e ventile para não trocar ar seco por mofo. O vigia continua medindo a curva do dia.",
      margemAteCritico,
      confianca: "alta",
      severidade: 1,
    };
  }
  if (umidadePct > limiares.atencao) {
    return {
      ...base,
      estado: "confortavel",
      rotulo: "Ar confortável no quarto",
      acao: "Umidade dentro da faixa do perfil. Mantenha água por perto e a vigia ligada para a queda da tarde.",
      margemAteCritico,
      confianca: "alta",
      severidade: 0,
    };
  }
  return {
    ...base,
    estado: "seco",
    rotulo: "Ar seco se instalando",
    acao: "Umidade abaixo da faixa de atenção do perfil. Prepare umidificação e acompanhe as próximas horas.",
    margemAteCritico,
    confianca,
    severidade: 1,
  };
}

const ORDEM_ESTADO = Object.freeze({
  confortavel: 0, umido: 1, seco: 2, "muito-seco": 3, critico: 4,
});

/**
 * Histerese anti-oscilação: piorar é imediato; melhorar saindo do
 * muito-seco ou do crítico exige a umidade subir margem acima do
 * limiar do estado atual, para o alerta não piscar a cada leitura.
 */
export function estadoComHisterese(estadoAnterior, entrada, margem = 4) {
  const atual = classificar(entrada);
  if (atual.estado === "sem-leitura" || !(estadoAnterior in ORDEM_ESTADO)) return atual;
  if (ORDEM_ESTADO[atual.estado] >= ORDEM_ESTADO[estadoAnterior]) return atual;
  if (estadoAnterior !== "critico" && estadoAnterior !== "muito-seco" && estadoAnterior !== "seco") {
    return atual;
  }
  const limiarDoAnterior = estadoAnterior === "critico"
    ? atual.limiares.critico
    : estadoAnterior === "muito-seco"
      ? atual.limiares.seco
      : atual.limiares.atencao;
  const margemOk = Math.max(0, Math.min(20, numeroFinito(margem, 4)));
  if (atual.umidadePct <= limiarDoAnterior + margemOk) {
    const forcado = classificar({
      ...entrada,
      umidadePct: limiarDoAnterior,
      horasAbaixo: Math.max(atual.horasAbaixo, atual.limiares.horasMinimas),
    });
    return { ...forcado, umidadePct: atual.umidadePct, margemAteCritico: atual.margemAteCritico, seguradoPorHisterese: true };
  }
  return atual;
}

export function formatarUmidade(umidadePct) {
  const n = normalizarUmidade(umidadePct);
  const texto = Number.isInteger(n) ? String(n) : n.toFixed(1).replace(".", ",");
  return `${texto}%`;
}

/**
 * Ponto de orvalho aproximado pela fórmula de Magnus, em graus
 * Celsius. Umidade zero ou fora da faixa devolve null, nunca um
 * número inventado.
 */
export function pontoOrvalho(temperaturaC, umidadePct) {
  const t = numeroFinito(temperaturaC, Number.NaN);
  const ur = numeroFinito(umidadePct, Number.NaN);
  if (!Number.isFinite(t) || !Number.isFinite(ur) || ur <= 0 || ur > 100) return null;
  if (t < -20 || t > 60) return null;
  const a = 17.27;
  const b = 237.7;
  const alfa = (a * t) / (b + t) + Math.log(ur / 100);
  return Math.round(((b * alfa) / (a - alfa)) * 10) / 10;
}

/**
 * Supervisão do sensor analógico de umidade no ADC de 12 bits, na
 * ligação documentada: banda baixa é curto ou cabo rompido, banda
 * média é circuito íntegro, banda alta é desconectado. Fora da
 * banda íntegra é sem leitura, nunca ar confortável.
 */
export function bandaSupervisao(leituraAdc) {
  const l = numeroFinito(leituraAdc, Number.NaN);
  if (!Number.isFinite(l)) return "falha";
  const limitado = Math.max(0, Math.min(4095, l));
  if (limitado <= 300) return "falha";
  if (limitado <= 3300) return "integro";
  return "falha";
}

/** Umidade em % do sensor analógico calibrado: 300 é 0%, 3300 é 100%. */
export function umidadeDoAdc(leituraAdc) {
  const l = numeroFinito(leituraAdc, Number.NaN);
  if (!Number.isFinite(l)) return null;
  if (bandaSupervisao(l) === "falha") return null;
  return normalizarUmidade(((l - 300) / 3000) * 100);
}

/**
 * Temperatura em graus do termistor analógico com calibração de
 * dois pontos declarada: ADC em 20 graus e ADC em 35 graus, medidos
 * na bancada de quem monta. Calibração inválida devolve null.
 */
export function temperaturaDoAdc(leituraAdc, adc20 = 1800, adc35 = 2600) {
  const l = numeroFinito(leituraAdc, Number.NaN);
  const a20 = numeroFinito(adc20, Number.NaN);
  const a35 = numeroFinito(adc35, Number.NaN);
  if (!Number.isFinite(l) || !Number.isFinite(a20) || !Number.isFinite(a35)) return null;
  if (Math.abs(a35 - a20) < 100) return null;
  const t = 20 + ((l - a20) * 15) / (a35 - a20);
  return Math.round(normalizarTemperatura(t) * 10) / 10;
}

/** Menor média móvel da janela de umidade, em amostras de 1 minuto. */
export function mediaMinimaJanela(amostras, janelaMinutos = 30) {
  const lista = (Array.isArray(amostras) ? amostras : []).map(normalizarUmidade);
  if (lista.length === 0) return null;
  const janela = Math.max(1, Math.min(240, Math.trunc(numeroFinito(janelaMinutos, 30))));
  const largura = Math.min(janela, lista.length);
  let menor = Number.POSITIVE_INFINITY;
  for (let i = 0; i + largura <= lista.length; i += 1) {
    const trecho = lista.slice(i, i + largura);
    const media = trecho.reduce((soma, v) => soma + v, 0) / largura;
    if (media < menor) menor = media;
  }
  return Math.round(menor * 10) / 10;
}

/**
 * Curva típica do dia seco no interior, para o simulador: umidade
 * alta de madrugada, queda à tarde e recuperação lenta à noite.
 * É cenário declarado de simulação, não medição nem previsão.
 */
export function gerarCurvaDia(umidadeMinimaTarde, umidadeMadrugada = 62) {
  const minima = normalizarUmidade(umidadeMinimaTarde);
  const madrugada = Math.max(minima, normalizarUmidade(umidadeMadrugada));
  const curva = [];
  for (let hora = 0; hora < 24; hora += 1) {
    const distanciaTarde = Math.abs(hora - 15);
    const fator = Math.min(1, distanciaTarde / 9);
    const umidade = Math.round(minima + (madrugada - minima) * fator);
    curva.push({ hora, umidadePct: umidade });
  }
  return curva;
}

/** Resumo do dia a partir de leituras horárias de umidade. */
export function resumoDia(leituras, tipo, limiarCritico) {
  const lista = (Array.isArray(leituras) ? leituras : [])
    .map((l) => ({ hora: l?.hora, umidadePct: normalizarUmidade(l?.umidadePct) }));
  const limiares = limiaresDe(tipo, limiarCritico);
  const minima = lista.length ? Math.min(...lista.map((l) => l.umidadePct)) : null;
  const horaMinima = lista.length
    ? lista.find((l) => l.umidadePct === minima).hora ?? null : null;
  return {
    leituras: lista.length,
    umidadeMinima: minima,
    horaDaMinima: horaMinima,
    horasAbaixoAtencao: lista.filter((l) => l.umidadePct <= limiares.atencao).length,
    horasAbaixoSeco: lista.filter((l) => l.umidadePct <= limiares.seco).length,
    horasAbaixoCritico: lista.filter((l) => l.umidadePct <= limiares.critico).length,
    limiares,
  };
}

export function validarQuarto(quarto) {
  const erros = [];
  const nome = typeof quarto?.nome === "string" ? quarto.nome.trim() : "";
  if (nome.length < 2) erros.push("Dê um nome ao quarto monitorado (pelo menos 2 letras).");
  if (nome.length > 60) erros.push("Nome do quarto com no máximo 60 caracteres.");
  if (!TIPOS_PERFIL.includes(quarto?.tipo)) erros.push("Escolha um perfil válido de quem dorme no quarto.");
  const umidade = numeroFinito(quarto?.umidadePct, Number.NaN);
  if (!Number.isFinite(umidade) || umidade < 0 || umidade > 100) {
    erros.push("Umidade do quarto entre 0% e 100%.");
  }
  const temperatura = numeroFinito(quarto?.temperaturaC, Number.NaN);
  if (!Number.isFinite(temperatura) || temperatura < -20 || temperatura > 60) {
    erros.push("Temperatura do quarto entre menos 20 e 60 graus.");
  }
  const horas = numeroFinito(quarto?.horasAbaixo, Number.NaN);
  if (!Number.isFinite(horas) || horas < 0 || horas > 600) {
    erros.push("Horas abaixo do limiar entre 0 e 600.");
  }
  const critico = quarto?.limiarCritico;
  if (critico !== undefined && critico !== null && critico !== "") {
    const c = numeroFinito(critico, Number.NaN);
    if (!Number.isFinite(c) || c < 5 || c > 60) {
      erros.push("Limiar crítico próprio entre 5% e 60%, ou deixe vazio para usar o padrão.");
    }
  }
  return { ok: erros.length === 0, erros, nome };
}

export function resumirQuartos(quartos) {
  const lista = Array.isArray(quartos) ? quartos : [];
  const resumo = {
    total: lista.length, confortavel: 0, umido: 0, seco: 0,
    muitoSeco: 0, critico: 0, semLeitura: 0, piorSeveridade: 0,
  };
  for (const quarto of lista) {
    const c = classificar(quarto);
    if (c.estado === "confortavel") resumo.confortavel += 1;
    else if (c.estado === "umido") resumo.umido += 1;
    else if (c.estado === "seco") resumo.seco += 1;
    else if (c.estado === "muito-seco") resumo.muitoSeco += 1;
    else if (c.estado === "critico") resumo.critico += 1;
    else resumo.semLeitura += 1;
    resumo.piorSeveridade = Math.max(resumo.piorSeveridade, c.severidade);
  }
  return resumo;
}

export const ACOES_RESPOSTA = Object.freeze([
  "ligou-umidificador",
  "ofereceu-agua",
  "toalha-molhada",
  "conferiu-quem-dorme",
]);

export function validarResposta(registro) {
  const erros = [];
  const acoes = Array.isArray(registro?.acoes) ? registro.acoes : [];
  if (acoes.length === 0) erros.push("Marque pelo menos uma ação feita na resposta ao ar seco.");
  for (const acao of acoes) {
    if (!ACOES_RESPOSTA.includes(acao)) erros.push(`Ação desconhecida: ${String(acao)}`);
  }
  if (!acoes.includes("conferiu-quem-dorme")) {
    erros.push("Conferir quem dorme no quarto é obrigatório: ar seco repetido cobra do nariz, da garganta e do sono.");
  }
  const quando = new Date(registro?.quando ?? "");
  if (Number.isNaN(quando.getTime())) erros.push("Data e hora da resposta inválidas.");
  const minima = numeroFinito(registro?.umidadeMinima, Number.NaN);
  if (!Number.isFinite(minima) || minima < 0 || minima > 100) {
    erros.push("Umidade mínima do dia entre 0% e 100%.");
  }
  const horas = numeroFinito(registro?.horasAbaixo, Number.NaN);
  if (!Number.isFinite(horas) || horas < 0 || horas > 600) {
    erros.push("Horas abaixo do limiar entre 0 e 600.");
  }
  return { ok: erros.length === 0, erros };
}

function escaparCsv(valor) {
  const texto = String(valor ?? "");
  const seguro = /^[=+\-@]/.test(texto) ? `'${texto}` : texto;
  if (/[",\n;]/.test(seguro)) return `"${seguro.replaceAll('"', '""')}"`;
  return seguro;
}

export function respostasParaCsv(registros) {
  const linhas = ["quando;quarto;perfil;acoes;umidade_minima_pct;horas_abaixo_limiar"];
  for (const r of Array.isArray(registros) ? registros : []) {
    linhas.push([
      escaparCsv(r.quando),
      escaparCsv(r.quartoNome),
      escaparCsv(rotuloPerfil(r.tipo)),
      escaparCsv((r.acoes ?? []).join("+")),
      escaparCsv(normalizarUmidade(r.umidadeMinima)),
      escaparCsv(normalizarHoras(r.horasAbaixo)),
    ].join(";"));
  }
  return linhas.join("\n") + "\n";
}

export function gerarRelatorioTexto(quartos, registros, geradoEmIso) {
  const resumo = resumirQuartos(quartos);
  const linhas = [
    "Ar Seco no Quarto: relatório dos quartos monitorados",
    `Gerado em: ${geradoEmIso}`,
    `Quartos monitorados: ${resumo.total} (confortável ${resumo.confortavel}, úmido ${resumo.umido}, seco ${resumo.seco}, muito seco ${resumo.muitoSeco}, crítico ${resumo.critico}, sem leitura ${resumo.semLeitura})`,
    "",
    "Quartos:",
  ];
  for (const quarto of Array.isArray(quartos) ? quartos : []) {
    const c = classificar(quarto);
    linhas.push(`- ${quarto.nome} (${rotuloPerfil(quarto.tipo)}): ${c.rotulo}; umidade de ${formatarUmidade(c.umidadePct)}, ${c.horasAbaixo} horas abaixo do limiar, temperatura de ${Math.round(c.temperaturaC)} graus. ${c.acao}`);
  }
  linhas.push("", `Respostas registradas: ${(registros ?? []).length}`);
  for (const r of registros ?? []) {
    linhas.push(`- ${r.quando} ${r.quartoNome}: ${(r.acoes ?? []).join(", ")} (umidade mínima de ${formatarUmidade(r.umidadeMinima)}, ${normalizarHoras(r.horasAbaixo)} horas abaixo do limiar)`);
  }
  linhas.push("", "Simulador sem hardware: os valores acima são os informados na tela, não medição em tempo real. Limiares padrão são parâmetros educativos ajustáveis, não recomendação médica.");
  return linhas.join("\n") + "\n";
}

/** Frescor: dado datado vence; vencido não pode parecer atual. */
export function dadoVencido(validoAteIso, hojeIso) {
  const validade = Date.parse(`${validoAteIso}T23:59:59Z`);
  const hoje = Date.parse(hojeIso);
  if (!Number.isFinite(validade) || !Number.isFinite(hoje)) return true;
  return hoje > validade;
}
