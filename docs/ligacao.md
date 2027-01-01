# Ligação e bancada: Ar Seco no Quarto

| Peça | Pino do ESP32 |
|---|---|
| Sensor de umidade analógico (sinal) | GPIO 35 |
| Termistor de temperatura (sinal) | GPIO 34 |
| Botão de reconhecimento | GPIO 26 |
| LED verde / amarelo / vermelho | GPIO 25 / 33 / 32 |
| Buzzer | GPIO 14 |
| Alimentação | 5 V USB, caixa ventilada longe do umidificador |

Umidade: módulo analógico de umidade relativa no GPIO 35, na altura de quem dorme, longe de janela, sol direto e saída do umidificador. Na ligação documentada, o ADC de 12 bits lê 300 no piso de 0% e 3300 no teto de 100%; banda íntegra entre 301 e 3300, fora dela é curto, cabo rompido ou sensor desconectado e vira sem leitura, nunca ar confortável. Sensor digital DHT22 ou SHT31 é alternativa de montagem, mantendo a mesma regra de limiar e a mesma falha visível quando a leitura some.

Temperatura: termistor com resistor divisor no GPIO 34, com calibração de dois pontos medida na bancada de quem monta: anote o ADC a 20 graus e a 35 graus contra um termômetro de referência e grave em `AR_SECO_ADC20` e `AR_SECO_ADC35` no `secrets.h`. Calibração com menos de 100 contagens entre os pontos é recusada pelo núcleo.

Calibração da umidade: confira contra um higrômetro conhecido em pelo menos dois momentos do dia, de madrugada e no meio da tarde seca, e ajuste o limiar crítico próprio do perfil se o quarto pedir. Queda isolada de ar-condicionado fica como seco; o alerta forte exige umidade no piso por horas, justamente o padrão da tarde e da noite secas.

Instalação: sensores na altura de quem dorme, caixa ventilada longe de cobertor, cabo sem esticar e buzzer audível do corredor. Não é dispositivo médico: o alerta pede umidificar com critério, oferecer água e conferir quem dorme ali; tosse persistente, sangramento ou falta de ar pedem atendimento de saúde.

Roteiro de bancada (HIL) para quem montar, sem bancada física neste ambiente: 1) ligar e conferir o serial (motivo do reinício, menor umidade gravada); 2) soprar ar úmido perto do sensor e ver a umidade subir sem buzzer; 3) secar o ar ao redor por pouco tempo e ver seco sem buzzer; 4) manter umidade baixa simulada e ver muito seco e crítico com buzzer conforme as horas abaixo do limiar; 5) segurar o botão por 0,8 s e confirmar o silêncio de 30 minutos; 6) desligar o cabo do sensor de umidade e ver sem leitura com buzzer em até 2 segundos; 7) com Wi-Fi, abrir a página local, conferir o JSON de `/status` e reconhecer com token; 8) reiniciar e conferir a menor umidade persistida.
