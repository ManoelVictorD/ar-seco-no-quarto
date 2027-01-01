# Firmware: Ar Seco no Quarto

Núcleo puro em `firmware/src/arseco.h/.cpp` (limiares por perfil de quem dorme no quarto, classificação por umidade e horas abaixo do limiar, histerese, banda de supervisão e umidade do sensor analógico, temperatura do termistor com calibração de dois pontos, token em tempo constante, webhook só para endereço privado), testável no host com Unity. `main.cpp` liga sensor de umidade, termistor, LEDs, buzzer, botão, NVS, watchdog e, com `secrets.h` do dono, Wi-Fi com página local e webhook privado.

## Comportamento

- Sensor de umidade no ADC (GPIO 35) com banda de supervisão: 300 é o piso de 0%, 3300 é o teto de 100%, banda íntegra entre eles; fora da banda por mais de 2 segundos é sem leitura, nunca ar confortável.
- Termistor no ADC (GPIO 34) com calibração de dois pontos declarada no `secrets.h` do dono (`AR_SECO_ADC20`, `AR_SECO_ADC35`); calibração inválida é recusada e a última temperatura válida é mantida como contexto.
- Classificação a cada 500 ms cruzando umidade, horas seguidas abaixo do limiar seco e temperatura, com histerese de 4 pontos para o alarme não piscar na borda. Queda isolada é seco; muito seco e crítico exigem persistência do perfil.
- Perfil de quem dorme no quarto e limiar crítico próprio são configuráveis no `secrets.h` do dono (`AR_SECO_PERFIL`, `AR_SECO_CRITICO`). Os padrões são parâmetros educativos ajustáveis, não recomendação médica, e se confirmam na bancada e no primeiro dia seco.
- LED por estado, buzzer em muito seco (1600 Hz), crítico (2200 Hz) e sem leitura (1200 Hz), botão segurado por 0,8 s reconhece e silencia por 30 minutos sem apagar a menor umidade registrada.
- Menor umidade, alertas e reconhecimentos em NVS; motivo do reinício no serial; watchdog de 30 s.
- Sem bancada HIL física nesta entrega: lógica provada em Unity no host e no simulador, roteiro de bancada em `docs/ligacao.md`.
- OTA A/B assinado ECDSA P-256 com anti-rollback e retorno automático; o ADR 0001 (sem OTA) foi superado pela resolução integral de 2026-12-21. Práticas ESP-09 itemizadas abaixo.

## Práticas ESP-09 itemizadas (2026-12-21)

Sequência monotônica de versão em NVS com anti-rollback sinalizado, confirmação de saúde da imagem antes de avançar a sequência, partições A/B versionadas, ferramentas de assinatura e provisionamento em tools/, e o que exige hardware (secure boot, flash encryption, HIL) nomeado como aberto em docs/ESPECIALISTAS.md e docs/PROVISIONAMENTO-ESP09.md, sem fingir o que não foi provado em bancada física.
