# Dicionário de dados: Ar Seco no Quarto

Quarto monitorado: nome (2 a 60 caracteres), tipo (quarto-crianca, quarto-idoso, doenca-respiratoria, casa-de-repouso, escola-creche, outro), umidadePct (0 a 100), temperaturaC (menos 20 a 60), horasAbaixo do limiar (0 a 600), leituraOk (booleano), limiarCritico opcional (5 a 60; vazio usa o padrão do perfil).

Resposta ao ar seco: quando (ISO 8601), quartoNome, tipo, acoes (ligou-umidificador, ofereceu-agua, toalha-molhada, conferiu-quem-dorme), umidadeMinima (0 a 100), horasAbaixo (0 a 600). Conferir quem dorme no quarto é obrigatório.

Estados: confortavel, umido, seco, muito-seco, critico e sem-leitura. Limiares padrão por perfil em umidade relativa % (atenção, seco, crítico, horas mínimas abaixo): criança 45/35/25 com 3 horas, idoso 45/35/25 com 3 horas, doença respiratória 50/40/30 com 2 horas, casa de repouso 45/35/25 com 2 horas, escola ou creche 42/32/22 com 3 horas, outro 40/30/20 com 3 horas. Limiar crítico próprio deriva seco em crítico mais 10 e atenção em crítico mais 20. Todo limiar é parâmetro educativo ajustável por perfil, não recomendação médica.

Firmware: umidade do quarto, temperatura em décimos de grau, horas seguidas abaixo do limiar seco, menor umidade, alertas e reconhecimentos em NVS. JSON local de `/status` com estado, umidade_pct, temperatura_x10, horas_abaixo_limiar, menor_umidade_pct, limiar_critico_pct, alertas, reconhecimentos e uptime_ms.

Dados datados: contexto do INMET de 31/12/2026 com validade até 31/01/2027 e leitura do alerta conferida em 31/12/2026 com validade até 30/06/2027. Frescor reprova o CI ao vencer.

## Passada ESP-01 a ESP-07, dados (ESP-06)

Grão declarado: uma linha por leitura classificada e uma por resposta registrada. Camada semântica: estado, umidade e limiar por perfil têm definição única neste dicionário; simulador, histórico e firmware leem a mesma definição, com limiares espelhados e testados. Dimensão de variação lenta tipo 2: N/A por superfície inexistente, sem armazém analítico; calibração nova vale da data do registro e o histórico guarda o limiar usado, sem reescrever dia seco antigo.

Contrato de dados: campo novo ou renomeado atualiza este dicionário e o teste de contrato na mesma passada; divergência entre dado e definição reprova no CI onde há suíte de contrato.
