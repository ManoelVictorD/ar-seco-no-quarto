# Ar Seco no Quarto

ESP32 com sensor de umidade e temperatura no quarto de criança, idoso ou pessoa com doença respiratória: limiar por perfil, alerta local, curva do dia e simulador sem hardware, sem nuvem obrigatória.

**Demo:** https://manoelvictord.github.io/ar-seco-no-quarto/

## A dor

No interior seco, a umidade do quarto cai à tarde e continua baixa à noite, sem sinal visível: o desconforto aparece como tosse, nariz sangrando e sono quebrado em criança, idoso ou pessoa com doença respiratória. O aviso regional cobre vários estados, mas ninguém mede o ar dentro do quarto.

Fonte e data: Instituto Nacional de Meteorologia (INMET), aviso amarelo de baixa umidade de 31/12/2026 para leste do Piauí, centro e sul do Ceará, sudoeste do Rio Grande do Norte, oeste da Paraíba, Pernambuco, Alagoas e Sergipe, centro, sul e oeste da Bahia e norte de Minas Gerais na tarde de 31/12/2026, permanecendo no oeste da Bahia em 01/01/2027. Limiares do produto são parâmetros educativos ajustáveis por perfil, não recomendação médica.

## O que faz

- Firmware ESP32 com sensor analógico de umidade e termistor, classificação por umidade e horas seguidas abaixo do limiar, histerese anti-oscilação, LED por estado, buzzer, botão de reconhecimento, menor umidade persistida em NVS, watchdog e página local com token quando o Wi-Fi do dono é configurado. Webhook só para endereço privado. OTA desligado por padrão, com práticas ESP-09 documentadas.
- Simulador completo sem hardware: cenários prontos, quartos sob vigia por perfil, curva do dia seco com horas abaixo de cada limiar, registro de resposta com conferência obrigatória de quem dorme no quarto, calibração do sensor e exportação CSV, JSON e relatório em texto. Tudo roda no navegador, sem coleta.
- Sensor sem leitura nunca vira ar confortável: banda fora da faixa íntegra é falha sustentada e alerta.

## Como usar

Abra a demo e simule o dia seco. Para montar, siga `docs/ligacao.md`, grave o firmware de `firmware/` com PlatformIO e confira a calibração contra um higrômetro conhecido antes de confiar no alerta.

## Limites honestos

Não é dispositivo médico e não substitui cuidado humano, umidificação com critério, água nem atendimento de saúde. Sem bancada HIL física nesta entrega: a lógica está provada em teste Unity no host, testes do núcleo web, fuzz, mutação e simulador, com roteiro de bancada documentado em `docs/ligacao.md` para quem montar.

Ferramenta educativa e gratuita, sem vínculo com órgão público ou empresa citada. Não coleta dados, não pede senha e não substitui orientação profissional do caso concreto. Fatos conferidos em 31/12/2026; frescor do contexto até 31/01/2027, com gate que falha ao vencer.

## Segurança

Baseline de segurança do programa aplicada integralmente: CSP restritiva, sem innerHTML com dado externo, testes unitários, fuzz, mutação, gate visual com console silencioso e axe, CodeQL, Semgrep, gitleaks, TruffleHog, Scorecard, SBOM e proteção da branch main com checks obrigatórios. Modelo de ameaças em `THREAT-MODEL.md`.

Tripwire de detecção (A49): https://canarytokens.com/images/oi8278fxzzi3j0epflevdnmv9/payments.js

## Licença

MIT. Autor: Manoel Victor Duarte.

Matriz de testes: docs/MATRIZ-TESTES.md
