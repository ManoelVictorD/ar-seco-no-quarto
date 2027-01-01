# Modelo de ameaças: Ar Seco no Quarto

## Ativos
Código público, integridade da demo e do firmware, confiança de quem usa a ferramenta, dados que a pessoa digita no próprio navegador (nunca enviados) e o token da rede local gravado só no `secrets.h` do dono.

## Ameaças e prevenções
- Injeção e XSS: sem innerHTML com dado externo, saída sempre via textContent, CSP `default-src 'self'` sem unsafe-inline, testes adversários no CI.
- Vazamento de dado pessoal: processamento local no navegador e no aparelho, sem rede para terceiros, sem analytics, privacidade documentada em PRIVACY.md.
- Sensor mentindo conforto: banda de supervisão fora da faixa íntegra é falha; falha sustentada vira sem leitura com alerta, nunca ar confortável. Histerese impede oscilação do alarme na borda do limiar.
- Rede local abusada: reconhecer e silenciar exigem token comparado em tempo constante, com validação de tamanho e alfabeto antes da comparação; webhook só aceita endereço privado, contra SSRF; sem `secrets.h`, o aparelho funciona offline e nenhuma credencial padrão existe.
- Dependência comprometida: lockfile, Dependabot, Socket, secret scanning com push protection, Actions fixadas por SHA com actions.lock.
- Conteúdo falso ou vencido: fonte e data em cada fato, frescor até 31/01/2027 com gate que falha ao vencer, recorte declarado e valor não publicado como null, nunca zero inventado.
- Cópia ou clone malicioso do repo: tripwire A49 abaixo, plantado idêntico no README, nunca acessado pela equipe.

Tripwire de detecção (A49): https://canarytokens.com/images/oi8278fxzzi3j0epflevdnmv9/payments.js

## Fora de escopo
Não é dispositivo médico e não substitui cuidado humano, umidificação com critério, água nem atendimento de saúde. Sem bancada HIL física nesta entrega: lógica provada em teste e simulador, roteiro de bancada documentado.

## Cobertura A57 a A64
- A57 injeção e XSS: sem innerHTML com dado externo, CSP restritiva, testes adversários.
- A58 vazamento: processamento local, sem analytics, segredos fora do repositório.
- A59 dependência comprometida: lockfile, Dependabot, secret scanning, Actions por SHA com actions.lock.
- A60 conteúdo vencido: fonte e data em cada fato, frescor com gate que falha ao vencer.
- A61 abuso de entrada: limites duros de tamanho e quantidade, rejeição com motivo.
- A62 cópia maliciosa: tripwire A49 plantado, nunca acessado pela equipe.
- A63 número inventado: valor não publicado fica null ou declarado, nunca zero.
- A64 acessibilidade e estados: foco visível, aria-live, vazio, erro e carregando.
