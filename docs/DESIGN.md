# Design: Ar Seco no Quarto

Identidade de céu sem nuvem sobre areia clara: azul de caixa de água, areia do interior seco, sol ocre e rachaduras no chão como objeto-assinatura, com gotas que somem conforme o ar seca. Diferente do modelo e dos projetos irmãos, sem paleta de marca e sem gráfico genérico.

Dor: a umidade do quarto cai à tarde e continua baixa à noite sem sinal visível, cobrando de criança, idoso e pessoa com doença respiratória.

Fonte e data: INMET, aviso amarelo de baixa umidade de 31/12/2026, com regiões e permanência no oeste da Bahia em 01/01/2027 registradas em `web/src/dados.js`, com frescor até 31/01/2027 e gate que falha ao vencer.

Limites: não é dispositivo médico. Limiares são parâmetros educativos ajustáveis por perfil. Sem bancada HIL física nesta entrega: lógica provada em teste e simulador.

## Jornada da tarefa principal
Blueprint de serviço, Percurso cognitivo, Divulgação progressiva e tree testing como práticas de UX da jornada. Estados vazio, erro, carregando e sucesso, foco visível, cores forçadas e movimento reduzido. A curva do dia é a peça central: 24 barras de umidade com a queda da tarde marcada, para a pessoa ver o dia secando antes de decidir.

## Arsenal aplicado (referência, decisão, evidência)

- Referência estudada: nanopb/nanopb (arsenal de 31/12/2026, tópico embedded: contrato de dados cabendo em aparelho pequeno, com memória declarada). Decisão sustentada: contrato de leitura enxuto e fechado entre sensor, firmware e página local, sem biblioteca externa e sem alocação aberta. Evidência no produto: `firmware/src/arseco.h` define `Leitura` e `Persistido` como estruturas fixas de tamanho declarado, o JSON de `/status` tem campos fechados e nomeados, e o núcleo C++ puro é testado no host com Unity sem dependência.
- Referência estudada: ActivityWatch/activitywatch (arsenal de 31/12/2026, tópico dashboard: tempo medido no próprio aparelho, sem entregar o perfil). Decisão sustentada: curva do dia, histórico de respostas e menor umidade ficam no aparelho e no navegador, sem nuvem, sem analytics e sem conta. Evidência no produto: `web/src/arseco.js` classifica o dia e a persistência localmente, o histórico usa localStorage com exportação CSV, JSON e texto, e o firmware guarda só menor umidade, alertas e reconhecimentos em NVS.
