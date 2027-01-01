# Arquitetura: Ar Seco no Quarto

- `web/src/core.js`: núcleo puro de regras (limiares por perfil, classificação por umidade e persistência, histerese, ponto de orvalho, supervisão e umidade do sensor, temperatura do termistor, curva e resumo do dia, validação, exportação, frescor). Sem DOM.
- `web/src/arseco.js`: classificação do dia seco e persistência entre dias, a partir de leituras horárias.
- `web/src/dados.js`: contexto datado do INMET com fonte e validade e cenários do simulador.
- `web/src/app.js`: interface do simulador, cena do céu seco, curva do dia, histórico local e exportação. Sem innerHTML com dado externo.
- `firmware/src/arseco.h/.cpp`: o mesmo núcleo em C++ puro, testável no host com Unity, espelhando limiares e estados do JS.
- `firmware/src/main.cpp`: amostragem do sensor de umidade e do termistor, horas abaixo do limiar, LED, buzzer, botão, NVS, watchdog e rede local opcional com token.
- Sem servidor, sem nuvem e sem conta: Pages serve o simulador e o aparelho fala só na rede local do dono.

## Passada ESP-01 a ESP-07, arquitetura (ESP-02)

Mapa de contextos delimitados (Fowler e Evans): Sensores (umidade e temperatura, amostragem e supervisão; linguagem: umidade, banda, sem leitura), Classificação (estados por perfil com histerese; linguagem: seco, muito seco, crítico), Resposta (histórico e registro de quem cuida; linguagem: dia seco, resposta, calibração). Sensores não decide estado, Classificação não lê hardware, Resposta não reclassifica o dia seco. O mesmo núcleo roda no simulador e no firmware, com limiares espelhados e testados. Termo que muda de sentido: limiar, que no sensor é leitura bruta do ADC e na classificação é o corte de umidade por perfil.

Topologia de times (Skelton e Pais): um único time alinhado ao fluxo do produto, dono de todos os contextos, sem time de plataforma nem de subsistema complicado nesta escala; interação por colaboração dentro do time e serviço apenas onde há contrato testado. Carga cognitiva avaliada: contextos nomeados acima são o limite do que o time precisa segurar.

CQRS: N/A justificado sem assimetria de leitura e escrita que pague modelo separado; leitura e escrita usam o mesmo núcleo e a mesma definição. Feature toggles: N/A sem lançamento gradual de funcionalidade para público; mudança entra versionada com teste. Saga e inbox: N/A sem transação distribuída entre serviços.
