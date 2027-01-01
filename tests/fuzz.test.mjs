import assert from "node:assert/strict";
import test from "node:test";
import {
  TIPOS_PERFIL, bandaSupervisao, classificar, estadoComHisterese,
  gerarCurvaDia, limiaresDe, pontoOrvalho, resumoDia, umidadeDoAdc,
  validarQuarto,
} from "../web/src/core.js";

// Fuzz determinístico com semente fixa: invariantes do ar seco.
function rng(semente) {
  let s = semente >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

test("fuzz: classificação sempre em estado conhecido e severidade 0 a 3", () => {
  const aleatorio = rng(20270102);
  const estados = new Set(["confortavel", "umido", "seco", "muito-seco", "critico", "sem-leitura"]);
  for (let i = 0; i < 2000; i += 1) {
    const tipo = TIPOS_PERFIL[Math.floor(aleatorio() * TIPOS_PERFIL.length)];
    const c = classificar({
      tipo,
      umidadePct: aleatorio() * 140 - 20,
      temperaturaC: aleatorio() * 80 - 20,
      horasAbaixo: Math.floor(aleatorio() * 700),
      leituraOk: aleatorio() > 0.1,
      limiarCritico: aleatorio() > 0.5 ? 5 + aleatorio() * 55 : undefined,
    });
    assert.ok(estados.has(c.estado), c.estado);
    assert.ok(c.severidade >= 0 && c.severidade <= 3);
    assert.ok(c.umidadePct >= 0 && c.umidadePct <= 100);
    assert.ok(c.limiares.atencao > c.limiares.seco && c.limiares.seco > c.limiares.critico);
    if (c.estado === "critico") {
      assert.ok(c.umidadePct <= c.limiares.critico);
      assert.ok(c.horasAbaixo >= c.limiares.horasMinimas);
    }
    if (c.estado === "confortavel") assert.ok(c.umidadePct > c.limiares.atencao);
  }
});

test("fuzz: umidade menor nunca melhora o estado, mesmas horas", () => {
  const ordem = { confortavel: 0, umido: 1, seco: 2, "muito-seco": 3, critico: 4 };
  const aleatorio = rng(42);
  for (let i = 0; i < 500; i += 1) {
    const tipo = TIPOS_PERFIL[Math.floor(aleatorio() * TIPOS_PERFIL.length)];
    const horas = Math.floor(aleatorio() * 24);
    let anterior = -1;
    for (let umidade = 68; umidade >= 0; umidade -= 4) {
      const c = classificar({ tipo, umidadePct: umidade, horasAbaixo: horas, temperaturaC: 32 });
      assert.ok(ordem[c.estado] >= anterior, `${tipo} ${umidade} ${c.estado}`);
      anterior = ordem[c.estado];
    }
  }
});

test("fuzz: ADC fora da banda é falha e umidade null", () => {
  const aleatorio = rng(7);
  for (let i = 0; i < 1000; i += 1) {
    const leitura = Math.floor(aleatorio() * 4096);
    if (leitura <= 300 || leitura > 3300) {
      assert.equal(bandaSupervisao(leitura), "falha");
      assert.equal(umidadeDoAdc(leitura), null);
    } else {
      const u = umidadeDoAdc(leitura);
      assert.ok(u >= 0 && u <= 100);
    }
  }
});

test("fuzz: curva, resumo, orvalho e validação sem quebrar", () => {
  const aleatorio = rng(99);
  for (let i = 0; i < 300; i += 1) {
    const curva = gerarCurvaDia(aleatorio() * 100, aleatorio() * 100);
    assert.equal(curva.length, 24);
    const resumo = resumoDia(curva, TIPOS_PERFIL[i % TIPOS_PERFIL.length]);
    assert.ok(resumo.horasAbaixoAtencao >= resumo.horasAbaixoSeco);
    assert.ok(resumo.horasAbaixoSeco >= resumo.horasAbaixoCritico);
    const orvalho = pontoOrvalho(aleatorio() * 60 - 10, aleatorio() * 120);
    assert.ok(orvalho === null || Number.isFinite(orvalho));
    const v = validarQuarto({
      nome: "Q".repeat(Math.floor(aleatorio() * 80)),
      tipo: TIPOS_PERFIL[i % TIPOS_PERFIL.length],
      umidadePct: aleatorio() * 120 - 10,
      temperaturaC: aleatorio() * 80 - 20,
      horasAbaixo: aleatorio() * 700,
    });
    assert.equal(typeof v.ok, "boolean");
    const l = limiaresDe("outro", aleatorio() * 100);
    assert.ok(l.atencao > l.seco && l.seco > l.critico);
    const h = estadoComHisterese("critico", { tipo: "outro", umidadePct: aleatorio() * 100, horasAbaixo: 8 });
    assert.ok(h.estado);
  }
});
