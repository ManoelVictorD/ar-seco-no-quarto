import assert from "node:assert/strict";
import test from "node:test";
import {
  ACOES_RESPOSTA, PERFIS, bandaSupervisao, classificar, dadoVencido,
  estadoComHisterese, formatarUmidade, gerarCurvaDia,
  gerarRelatorioTexto, limiaresDe, mediaMinimaJanela,
  normalizarHoras, normalizarTemperatura, normalizarUmidade,
  pontoOrvalho, respostasParaCsv, resumirQuartos, resumoDia,
  rotuloPerfil, temperaturaDoAdc, umidadeDoAdc, validarQuarto,
  validarResposta,
} from "../web/src/core.js";
import { classificarDia, persistencia } from "../web/src/arseco.js";
import { CENARIOS, CONTEXTO_INMET } from "../web/src/dados.js";

test("perfis: doença respiratória avisa mais cedo que outro quarto", () => {
  assert.equal(PERFIS["doenca-respiratoria"].critico, 30);
  assert.equal(PERFIS.outro.critico, 20);
  assert.equal(PERFIS["quarto-crianca"].atencao, 45);
  assert.equal(rotuloPerfil("quarto-crianca"), "Quarto de criança");
  assert.equal(rotuloPerfil("inexistente"), "Outro quarto da casa");
});

test("ar confortável acima da atenção", () => {
  const c = classificar({ tipo: "quarto-crianca", umidadePct: 55, temperaturaC: 27, horasAbaixo: 0 });
  assert.equal(c.estado, "confortavel");
  assert.equal(c.severidade, 0);
  assert.equal(c.margemAteCritico, 30);
});

test("crítico no limiar exato com persistência, e não antes", () => {
  assert.equal(classificar({ tipo: "quarto-crianca", umidadePct: 25, horasAbaixo: 3 }).estado, "critico");
  assert.notEqual(classificar({ tipo: "quarto-crianca", umidadePct: 26, horasAbaixo: 9 }).estado, "critico");
  assert.equal(classificar({ tipo: "quarto-crianca", umidadePct: 18, horasAbaixo: 1 }).estado, "seco");
});

test("muito seco exige persistência do perfil", () => {
  assert.equal(classificar({ tipo: "quarto-crianca", umidadePct: 27, horasAbaixo: 6 }).estado, "muito-seco");
  assert.equal(classificar({ tipo: "doenca-respiratoria", umidadePct: 38, horasAbaixo: 2 }).estado, "muito-seco");
});

test("mesma umidade, perfis diferentes, estados diferentes", () => {
  const entrada = { umidadePct: 28, temperaturaC: 34, horasAbaixo: 8 };
  assert.equal(classificar({ tipo: "doenca-respiratoria", ...entrada }).estado, "critico");
  assert.equal(classificar({ tipo: "outro", ...entrada }).estado, "muito-seco");
});

test("seco se instalando e ar úmido", () => {
  assert.equal(classificar({ tipo: "quarto-idoso", umidadePct: 38, horasAbaixo: 4 }).estado, "seco");
  assert.equal(classificar({ tipo: "quarto-idoso", umidadePct: 44, horasAbaixo: 0 }).estado, "seco");
  assert.equal(classificar({ tipo: "quarto-idoso", umidadePct: 75, horasAbaixo: 0 }).estado, "umido");
});

test("sem leitura vence qualquer umidade e nunca é confortável", () => {
  const c = classificar({ tipo: "quarto-crianca", umidadePct: 60, leituraOk: false });
  assert.equal(c.estado, "sem-leitura");
  assert.equal(c.margemAteCritico, null);
  assert.match(c.acao, /não é ar bom/);
});

test("limiar crítico próprio deriva seco e atenção; inválido volta ao padrão", () => {
  const l = limiaresDe("quarto-crianca", 28);
  assert.deepEqual([l.atencao, l.seco, l.critico, l.proprio], [48, 38, 28, true]);
  assert.equal(limiaresDe("quarto-crianca", 90).proprio, false);
  assert.equal(limiaresDe("quarto-crianca", "").critico, 25);
  assert.equal(classificar({ tipo: "quarto-crianca", umidadePct: 28, horasAbaixo: 5, limiarCritico: 28 }).estado, "critico");
});

test("histerese segura melhora perto do limiar e libera longe", () => {
  const segurado = estadoComHisterese("critico", { tipo: "quarto-crianca", umidadePct: 27, horasAbaixo: 6 });
  assert.equal(segurado.estado, "critico");
  assert.equal(segurado.seguradoPorHisterese, true);
  assert.equal(segurado.umidadePct, 27);
  const liberado = estadoComHisterese("critico", { tipo: "quarto-crianca", umidadePct: 40, horasAbaixo: 0 });
  assert.notEqual(liberado.estado, "critico");
  assert.equal(estadoComHisterese("confortavel", { tipo: "quarto-crianca", umidadePct: 20, horasAbaixo: 6 }).estado, "critico");
  assert.equal(estadoComHisterese("critico", { tipo: "quarto-crianca", umidadePct: 60, leituraOk: false }).estado, "sem-leitura");
  assert.equal(estadoComHisterese("desconhecido", { tipo: "quarto-crianca", umidadePct: 55 }).estado, "confortavel");
});

test("normalizações prendem extremos e lixo", () => {
  assert.equal(normalizarUmidade(-5), 0);
  assert.equal(normalizarUmidade(140), 100);
  assert.equal(normalizarUmidade("abc"), 0);
  assert.equal(normalizarTemperatura(99), 60);
  assert.equal(normalizarTemperatura(-99), -20);
  assert.equal(normalizarHoras(9999), 600);
  assert.equal(normalizarHoras(2.9), 2);
  assert.equal(formatarUmidade(27), "27%");
  assert.equal(formatarUmidade(27.5), "27,5%");
});

test("ponto de orvalho aproximado e null honesto", () => {
  assert.equal(pontoOrvalho(30, 100), 30);
  assert.ok(pontoOrvalho(34, 20) < 10);
  assert.equal(pontoOrvalho(34, 0), null);
  assert.equal(pontoOrvalho(99, 50), null);
  assert.equal(pontoOrvalho("x", 50), null);
});

test("banda de supervisão: falha fora da banda íntegra", () => {
  assert.equal(bandaSupervisao(0), "falha");
  assert.equal(bandaSupervisao(300), "falha");
  assert.equal(bandaSupervisao(301), "integro");
  assert.equal(bandaSupervisao(3300), "integro");
  assert.equal(bandaSupervisao(3301), "falha");
  assert.equal(bandaSupervisao(4095), "falha");
  assert.equal(bandaSupervisao(Number.NaN), "falha");
});

test("umidade do ADC calibrado e null em falha", () => {
  assert.equal(umidadeDoAdc(1800), 50);
  assert.equal(umidadeDoAdc(3300), 100);
  assert.equal(umidadeDoAdc(100), null);
  assert.equal(umidadeDoAdc("x"), null);
});

test("temperatura do termistor com dois pontos", () => {
  assert.equal(temperaturaDoAdc(1800), 20);
  assert.equal(temperaturaDoAdc(2600), 35);
  assert.equal(temperaturaDoAdc(2200), 27.5);
  assert.equal(temperaturaDoAdc(2200, 1800, 1850), null);
  assert.equal(temperaturaDoAdc("x"), null);
});

test("média mínima da janela e curva do dia", () => {
  assert.equal(mediaMinimaJanela([50, 40, 30, 20], 2), 25);
  assert.equal(mediaMinimaJanela([], 30), null);
  const curva = gerarCurvaDia(24);
  assert.equal(curva.length, 24);
  assert.equal(curva[15].umidadePct, 24);
  assert.ok(curva[0].umidadePct > curva[15].umidadePct);
  const resumo = resumoDia(curva, "quarto-crianca");
  assert.equal(resumo.umidadeMinima, 24);
  assert.equal(resumo.horaDaMinima, 15);
  assert.ok(resumo.horasAbaixoSeco >= 1);
  assert.equal(resumoDia([], "outro").umidadeMinima, null);
});

test("validar quarto cobra nome, perfil e faixas", () => {
  assert.equal(validarQuarto({ nome: "Quarto da criança", tipo: "quarto-crianca", umidadePct: 27, temperaturaC: 34, horasAbaixo: 6 }).ok, true);
  assert.equal(validarQuarto({ nome: "A", tipo: "x", umidadePct: 120, temperaturaC: 99, horasAbaixo: -1 }).ok, false);
  assert.equal(validarQuarto({ nome: "Ok quarto", tipo: "outro", umidadePct: 30, temperaturaC: 30, horasAbaixo: 2, limiarCritico: 90 }).ok, false);
  assert.equal(validarQuarto({ nome: "Ok quarto", tipo: "outro", umidadePct: 30, temperaturaC: 30, horasAbaixo: 2, limiarCritico: "" }).ok, true);
});

test("resumo de quartos conta estados e pior severidade", () => {
  const r = resumirQuartos([
    { tipo: "quarto-crianca", umidadePct: 55, horasAbaixo: 0 },
    { tipo: "quarto-crianca", umidadePct: 20, horasAbaixo: 8 },
    { tipo: "quarto-idoso", umidadePct: 40, leituraOk: false },
    { tipo: "quarto-idoso", umidadePct: 75, horasAbaixo: 0 },
    { tipo: "quarto-idoso", umidadePct: 38, horasAbaixo: 4 },
    { tipo: "quarto-crianca", umidadePct: 27, horasAbaixo: 6 },
  ]);
  assert.deepEqual([r.total, r.confortavel, r.critico, r.semLeitura, r.umido, r.seco, r.muitoSeco, r.piorSeveridade],
    [6, 1, 1, 1, 1, 1, 1, 3]);
  assert.equal(resumirQuartos(null).total, 0);
});

test("resposta exige conferir quem dorme e ação conhecida", () => {
  assert.ok(ACOES_RESPOSTA.includes("conferiu-quem-dorme"));
  const base = { quando: "2027-01-02T15:00:00Z", umidadeMinima: 24, horasAbaixo: 6 };
  assert.equal(validarResposta({ ...base, acoes: ["ligou-umidificador", "conferiu-quem-dorme"] }).ok, true);
  assert.equal(validarResposta({ ...base, acoes: ["ligou-umidificador"] }).ok, false);
  assert.equal(validarResposta({ ...base, acoes: ["voou", "conferiu-quem-dorme"] }).ok, false);
  assert.equal(validarResposta({ ...base, acoes: [], quando: "ontem" }).ok, false);
});

test("CSV escapa fórmula e separador; relatório declara simulador", () => {
  const csv = respostasParaCsv([{
    quando: "2027-01-02T15:00:00Z", quartoNome: "=perigo;quarto", tipo: "quarto-crianca",
    acoes: ["conferiu-quem-dorme"], umidadeMinima: 24, horasAbaixo: 6,
  }]);
  assert.match(csv, /'=perigo;quarto/);
  assert.match(csv, /umidade_minima_pct/);
  const txt = gerarRelatorioTexto(
    [{ nome: "Quarto da criança", tipo: "quarto-crianca", umidadePct: 20, temperaturaC: 36, horasAbaixo: 8 }],
    [{ quando: "2027-01-02T15:00:00Z", quartoNome: "Quarto da criança", acoes: ["conferiu-quem-dorme"], umidadeMinima: 20, horasAbaixo: 8 }],
    "2027-01-02T18:00:00Z",
  );
  assert.match(txt, /Ar crítico/);
  assert.match(txt, /não medição em tempo real/);
  assert.match(txt, /não recomendação médica/);
});

test("frescor reprova vencido e data inválida", () => {
  assert.equal(dadoVencido("2027-01-31", "2027-01-02T12:00:00Z"), false);
  assert.equal(dadoVencido("2027-01-31", "2027-03-01T12:00:00Z"), true);
  assert.equal(dadoVencido("lixo", "2027-01-02"), true);
});

test("dia seco: mínima, horas abaixo de 30 e persistência", () => {
  const dia = classificarDia([
    { hora: 3, umidade: 62, temperatura: 24 },
    { hora: 15, umidade: 18, temperatura: 36 },
    { hora: 16, umidade: 22, temperatura: 35 },
  ]);
  assert.equal(dia.nivel, "critico");
  assert.equal(dia.horasAbaixoDe30, 2);
  assert.equal(dia.alerta, true);
  assert.equal(classificarDia([{ hora: 10, umidade: 55, temperatura: 27 }]).nivel, "confortavel");
  assert.throws(() => classificarDia([]), TypeError);
  assert.equal(persistencia([dia, dia, dia]).sequencia, true);
});

test("cenários prontos classificam como o nome promete", () => {
  const porId = Object.fromEntries(CENARIOS.map((c) => [c.id, classificar(c).estado]));
  assert.equal(porId.confortavel, "confortavel");
  assert.equal(porId["queda-isolada"], "seco");
  assert.equal(porId.seco, "seco");
  assert.equal(porId["muito-seco"], "muito-seco");
  assert.equal(porId.critico, "critico");
  assert.equal(porId["sem-leitura"], "sem-leitura");
  assert.equal(CONTEXTO_INMET.dataPublicacao, "2026-12-31");
});

test("cobertura de bordas: histerese de úmido, muito seco e seco", () => {
  assert.equal(estadoComHisterese("umido", { tipo: "outro", umidadePct: 55, horasAbaixo: 0 }).estado, "confortavel");
  const ms = estadoComHisterese("muito-seco", { tipo: "quarto-crianca", umidadePct: 38, horasAbaixo: 6 });
  assert.equal(ms.estado, "muito-seco");
  assert.equal(ms.seguradoPorHisterese, true);
  const seco = estadoComHisterese("seco", { tipo: "quarto-crianca", umidadePct: 47, horasAbaixo: 4 });
  assert.equal(seco.estado, "seco");
  assert.equal(estadoComHisterese("critico", { tipo: "quarto-crianca", umidadePct: 60, horasAbaixo: 0 }, "lixo").estado, "confortavel");
});

test("cobertura de bordas: entradas vazias e inválidas não quebram", () => {
  assert.equal(classificar().estado, "seco");
  assert.equal(classificar(null).estado, "seco");
  assert.equal(limiaresDe("inexistente", null).critico, 20);
  assert.equal(gerarCurvaDia(50, 30)[15].umidadePct, 50);
  assert.equal(mediaMinimaJanela([40, 30], "lixo"), 35);
  assert.equal(mediaMinimaJanela("lixo"), null);
  assert.equal(temperaturaDoAdc(2200, 2600, 1800), 27.5);
  assert.equal(pontoOrvalho(30, 120), null);
  assert.equal(bandaSupervisao(-50), "falha");
  assert.equal(bandaSupervisao(9999), "falha");
  assert.equal(validarQuarto({ nome: "x".repeat(61), tipo: "outro", umidadePct: 30, temperaturaC: 30, horasAbaixo: 1 }).ok, false);
  assert.equal(validarQuarto(null).ok, false);
  assert.match(respostasParaCsv(null), /quando;quarto/);
  assert.match(gerarRelatorioTexto(null, null, "2027-01-02T00:00:00Z"), /Quartos monitorados: 0/);
  assert.equal(dadoVencido("2027-01-31", "lixo"), true);
  assert.equal(resumoDia(null, "outro").leituras, 0);
});

test("cobertura de bordas: resposta com mínima e horas inválidas", () => {
  const r = validarResposta({
    quando: "2027-01-02T15:00:00Z", acoes: ["conferiu-quem-dorme"],
    umidadeMinima: 140, horasAbaixo: 999,
  });
  assert.equal(r.ok, false);
  assert.equal(r.erros.length, 2);
  assert.equal(validarResposta(null).ok, false);
});
