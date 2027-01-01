#pragma once
#include <cstdint>
#include <cstddef>

// Nucleo puro do Ar Seco no Quarto (sem Arduino): testavel no host.
// O ar seco dentro do quarto e classificado por dois sinais
// cruzados: a umidade relativa em % e as horas seguidas abaixo do
// limiar, com a temperatura como contexto. Queda isolada pode ser
// ar-condicionado: seco por pouco tempo nao e quarto muito seco.
// Limiares padrao sao parametros educativos ajustaveis por perfil,
// nao recomendacao medica. Sem leitura nunca vira ar confortavel.
namespace arseco {

enum class Estado : uint8_t {
  Confortavel = 0,
  Umido = 1,
  Seco = 2,
  MuitoSeco = 3,
  Critico = 4,
  SemLeitura = 5,
};

enum class Perfil : uint8_t {
  QuartoCrianca = 0,
  QuartoIdoso = 1,
  DoencaRespiratoria = 2,
  CasaDeRepouso = 3,
  EscolaCreche = 4,
  Outro = 5,
};

struct Limiares {
  uint8_t atencao;
  uint8_t seco;
  uint8_t critico;
  uint8_t horasMinimas;
};

Limiares limiaresDe(Perfil perfil);
// Limiar critico proprio de 5 a 60: seco e critico mais 10, atencao
// e critico mais 20. Fora da faixa, devolve o padrao do perfil.
Limiares limiaresComCriticoProprio(Perfil perfil, uint8_t critico);

struct Leitura {
  uint8_t umidadePct;      // umidade relativa do quarto, 0 a 100
  uint16_t horasAbaixo;    // horas seguidas abaixo do limiar seco
  int16_t temperaturaX10;  // temperatura do quarto em decimos de grau
  bool leituraOk;
};

Estado classificar(Perfil perfil, const Leitura& leitura);
Estado classificarComLimiares(const Limiares& limiares, const Leitura& leitura);
const char* nomeEstado(Estado estado);
uint8_t severidade(Estado estado);

// Histerese anti-oscilacao: melhorar saindo do seco, muito seco ou
// critico exige a umidade subir margem acima do limiar do estado
// atual. Piorar e imediato.
Estado estadoComHisterese(Estado anterior, const Limiares& limiares,
                          const Leitura& leitura, uint8_t margem = 4);

// Supervisao do sensor analogico de umidade no ADC de 12 bits:
// banda baixa e curto ou cabo rompido, banda media e circuito
// integro, banda alta e desconectado.
enum class Banda : uint8_t { Falha = 0, Integro = 1 };
Banda bandaSupervisao(int leituraAdc);
// Umidade em % do sensor calibrado (300 e 0%, 3300 e 100%); -1 em falha.
int umidadeDoAdc(int leituraAdc);
// Temperatura em decimos de grau do termistor com calibracao de
// dois pontos (ADC a 20 e a 35 graus); -999 com calibracao invalida.
int temperaturaX10DoAdc(int leituraAdc, int adc20 = 1800, int adc35 = 2600);

// Relogio monotonico com volta de 32 bits (millis do ESP32).
uint32_t decorridoMs(uint32_t inicioMs, uint32_t agoraMs);

// Validacao de entrada de rede (ESP-09, ETSI EN 303 645, provisao
// 5.13): token recebido so e aceito para comparacao com tamanho entre
// 16 e 128 e alfabeto fechado imprimivel sem espaco.
bool entradaTokenValida(const char* recebido);

// Comparacao de token em tempo constante (sem vazamento por prefixo).
bool tokenConfere(const char* esperado, const char* recebido);

// Webhook so para endereco privado/local (anti-SSRF na rede de casa).
bool ipv4Privado(uint8_t a, uint8_t b, uint8_t c, uint8_t d);
bool urlLocalSegura(const char* url);

// Estado persistido minimo (NVS): menor umidade, alertas, estado.
struct Persistido {
  uint8_t menorUmidade = 100;
  uint32_t alertas = 0;
  uint32_t reconhecimentos = 0;
  uint32_t ultimoEstado = 5;
};

}  // namespace arseco
