# Ar Seco no Quarto: quando o ar seca

O aviso regional cobre vários estados; o ar que seca dentro do quarto à tarde e continua baixo à noite é o que este aparelho mede. ESP32 com sensor de umidade e termistor: umidade cruzada com horas seguidas abaixo do limiar separa queda isolada de quarto muito seco, e o aviso sai a tempo de umidificar, oferecer água e conferir quem dorme ali. Queda sozinha de ar-condicionado não vira alerta forte.

## Diagnóstico no quarto e na bancada

Alerta em dia comum, sem secura: limiar crítico alto demais para aquele perfil ou sensor perto de saída de ar-condicionado. Confira a menor umidade guardada na NVS e os contadores antes de ajustar; o núcleo em `firmware/src/arseco.cpp` avalia a cada 500 ms, com histerese de 4 pontos. Silêncio durante ar seco de verdade é o defeito oposto: sensor longe de quem dorme, cabo rompido ou alimentação caída. Sem leitura, o comportamento correto é alertar a falha, nunca fingir ar confortável. A ligação física está em `docs/ligacao.md` e o provisionamento em `docs/PROVISIONAMENTO-ESP09.md`. Sem bancada HIL física nesta entrega: roteiro de bancada documentado para quem montar.

Token de rede fora do formato é recusado antes da comparação, por tamanho e alfabeto fechado: recusa de reconhecer ou silenciar sem token válido é a trava de segurança operando, não defeito. Sem Wi-Fi, o aviso local segue offline, porque ar seco não espera roteador.

## Simulador e paridade

A página pública simula o mesmo núcleo que roda no aparelho. Se o simulador classifica como crítico o que o firmware chama de seco, a paridade quebrou: `npm test` exercita a lógica compartilhada e `pio test -e native` roda os testes Unity do núcleo em host. Subida com divergência entre os dois lados está proibida neste projeto.

## Gravar, subir e voltar

Firmware novo: `pio run -e esp32dev` compila, `pio run -e esp32dev -t upload` grava por cabo. A sequência de versão persistida recusa imagem mais antiga pelo anti-rollback de `firmware/src/esp09_guard.h`; voltar significa gravar a imagem anterior aceita ou publicar correção com sequência maior, jamais forçar downgrade. A NVS mantém menor umidade e contadores entre gravações, e é esse histórico que permite julgar se o ajuste de limiar melhorou. Simulador: merge na main, `pages.yml` republica, e a conferência é rodar os cenários de queda isolada e de ar crítico na tela. Rollback da página é reverter o commit; do aparelho, o caminho por cabo acima, detalhado em `docs/ROLLBACK.md`.

## Saúde acompanhada

Aparelho: watchdog de 30 segundos, avaliação contínua e alerta local sem depender de rede, conforme `docs/SLO.md`. Página: `uptime.yml` horário com orçamento de erro de 1% ao mês. Contexto de alerta com frescor vencido reprova o CI até atualizar a fonte ou retirar o texto, para a página não prometer cobertura que não tem.

## Escalação: quem chamar quando o ar seca

Responsável: Manoel Victor Duarte. Relato de campo que ajuda traz perfil de quem dorme no quarto, posição do sensor, menor umidade registrada e o que foi feito na resposta. Sem esses itens, ajuste de limiar é adivinhação. Segurança do aparelho pelo canal privado do `SECURITY.md`.
