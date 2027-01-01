// Dia seco no quarto: mínima de umidade, horas abaixo do limiar e
// persistência entre dias. Aviso amarelo de baixa umidade do INMET
// de 31/12/2026 no interior; a tarde seca dentro do quarto é o que
// ninguém mede sem sensor.
export function classificarDia(leituras) {
  // leituras: [{hora, umidade, temperatura}] ao longo do dia.
  if (!Array.isArray(leituras) || !leituras.length) throw new TypeError("leituras_invalidas");
  const minima = Math.min(...leituras.map((l) => l.umidade));
  const horasAbaixoDe30 = leituras.filter((l) => l.umidade <= 30).length;
  const temperaturaMedia = leituras.reduce((s, l) => s + l.temperatura, 0) / leituras.length;
  const nivel = minima <= 20 ? "critico" : minima <= 30 ? "muito-seco" : minima <= 40 ? "seco" : "confortavel";
  return {
    minima, horasAbaixoDe30, temperaturaMedia: Math.round(temperaturaMedia), nivel,
    alerta: nivel === "critico" || nivel === "muito-seco",
    acao: nivel === "confortavel"
      ? "Dia de ar confortável: mantenha água por perto e a vigia ligada."
      : "Dia seco no quarto: umidifique com critério, ofereça água e confira criança, idoso e quem tem doença respiratória.",
  };
}
export function persistencia(dias) {
  const secos = dias.filter((d) => d.alerta).length;
  return { dias: dias.length, secos, sequencia: secos >= 3 };
}
