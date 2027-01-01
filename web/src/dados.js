// Dados datados com fonte. Sem fingir tempo real: cada fato carrega
// fonte, data e validade. scripts/frescor-dados.py reprova o CI
// quando a validade vence, para o texto ser atualizado ou retirado.
export const CONTEXTO_INMET = Object.freeze({
  titulo: "Aviso amarelo de baixa umidade no interior",
  fonte: "Instituto Nacional de Meteorologia (INMET), aviso amarelo de baixa umidade",
  dataPublicacao: "2026-12-31",
  validoAte: "2027-01-31",
  url: "https://portal.inmet.gov.br/",
  fatos: Object.freeze([
    "Em 31/12/2026 o INMET manteve aviso amarelo de baixa umidade para a tarde de 31/12 no leste do Piauí, centro e sul do Ceará, sudoeste do Rio Grande do Norte, oeste da Paraíba, Pernambuco, Alagoas e Sergipe, centro, sul e oeste da Bahia e norte de Minas Gerais.",
    "O aviso permanecia no oeste da Bahia em 01/01/2027, segundo o mesmo registro de 31/12/2026.",
    "O aviso regional não diz quanto secou o quarto da criança ou do idoso à tarde e à noite. É essa umidade interna, medida hora a hora, que este projeto acompanha.",
  ]),
});

export const LEITURA_DO_ALERTA = Object.freeze({
  fonte: "INMET, aviso amarelo de baixa umidade de 31/12/2026",
  dataConferencia: "2026-12-31",
  validoAte: "2027-06-30",
  url: "https://portal.inmet.gov.br/",
  texto:
    "Em período de baixa umidade, a orientação geral é hidratar, umidificar o ambiente com critério e proteger criança, idoso e pessoa com doença respiratória. Este projeto não é dispositivo médico nem substitui cuidado humano ou atendimento de saúde: ele mede umidade e temperatura do quarto, percebe o ar seco persistente e avisa para umidificar, oferecer água e conferir quem dorme ali. Limiares são parâmetros educativos ajustáveis por perfil, não recomendação médica.",
});

export const CENARIOS = Object.freeze([
  { id: "confortavel", nome: "Ar confortável", tipo: "quarto-crianca", umidadePct: 55, temperaturaC: 27, horasAbaixo: 0, leituraOk: true },
  { id: "queda-isolada", nome: "Queda seca isolada", tipo: "quarto-crianca", umidadePct: 28, temperaturaC: 31, horasAbaixo: 1, leituraOk: true },
  { id: "seco", nome: "Ar seco se instalando", tipo: "quarto-idoso", umidadePct: 38, temperaturaC: 32, horasAbaixo: 4, leituraOk: true },
  { id: "muito-seco", nome: "Quarto muito seco", tipo: "quarto-crianca", umidadePct: 27, temperaturaC: 34, horasAbaixo: 6, leituraOk: true },
  { id: "critico", nome: "Ar crítico", tipo: "doenca-respiratoria", umidadePct: 18, temperaturaC: 36, horasAbaixo: 8, leituraOk: true },
  { id: "sem-leitura", nome: "Sensor sem leitura", tipo: "quarto-idoso", umidadePct: 40, temperaturaC: 30, horasAbaixo: 0, leituraOk: false },
]);
