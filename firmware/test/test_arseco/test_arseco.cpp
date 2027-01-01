#include <unity.h>

#include "arseco.h"

using arseco::Banda;
using arseco::Estado;
using arseco::Leitura;
using arseco::Perfil;

static Leitura leitura(uint8_t umidade, uint16_t horas, int16_t tempX10 = 320,
                       bool ok = true) {
  return Leitura{umidade, horas, tempX10, ok};
}

void test_limiares_crianca() {
  const auto l = arseco::limiaresDe(Perfil::QuartoCrianca);
  TEST_ASSERT_EQUAL_UINT8(45, l.atencao);
  TEST_ASSERT_EQUAL_UINT8(35, l.seco);
  TEST_ASSERT_EQUAL_UINT8(25, l.critico);
  TEST_ASSERT_EQUAL_UINT8(3, l.horasMinimas);
  TEST_ASSERT_TRUE(arseco::limiaresDe(Perfil::DoencaRespiratoria).critico > l.critico);
}

void test_confortavel_umido_e_seco() {
  TEST_ASSERT_EQUAL(Estado::Confortavel,
                    arseco::classificar(Perfil::QuartoCrianca, leitura(55, 0)));
  TEST_ASSERT_EQUAL(Estado::Umido,
                    arseco::classificar(Perfil::QuartoCrianca, leitura(75, 0)));
  TEST_ASSERT_EQUAL(Estado::Seco,
                    arseco::classificar(Perfil::QuartoIdoso, leitura(38, 4)));
  // Queda isolada sem persistencia: seco, nunca critico.
  TEST_ASSERT_EQUAL(Estado::Seco,
                    arseco::classificar(Perfil::QuartoCrianca, leitura(18, 1)));
}

void test_muito_seco_e_critico() {
  TEST_ASSERT_EQUAL(Estado::MuitoSeco,
                    arseco::classificar(Perfil::QuartoCrianca, leitura(27, 6)));
  TEST_ASSERT_EQUAL(Estado::Critico,
                    arseco::classificar(Perfil::QuartoCrianca, leitura(25, 3)));
  TEST_ASSERT_EQUAL(Estado::Critico,
                    arseco::classificar(Perfil::DoencaRespiratoria, leitura(18, 8)));
}

void test_mesma_umidade_perfis_diferentes() {
  TEST_ASSERT_EQUAL(Estado::Critico,
                    arseco::classificar(Perfil::DoencaRespiratoria, leitura(28, 8)));
  TEST_ASSERT_EQUAL(Estado::MuitoSeco,
                    arseco::classificar(Perfil::Outro, leitura(28, 8)));
}

void test_sem_leitura_nunca_confortavel() {
  TEST_ASSERT_EQUAL(Estado::SemLeitura,
                    arseco::classificar(Perfil::QuartoCrianca, leitura(60, 0, 300, false)));
  TEST_ASSERT_EQUAL(Estado::SemLeitura,
                    arseco::classificar(Perfil::QuartoCrianca, leitura(10, 9, 360, false)));
}

void test_limiar_proprio() {
  const auto l = arseco::limiaresComCriticoProprio(Perfil::QuartoCrianca, 28);
  TEST_ASSERT_EQUAL_UINT8(48, l.atencao);
  TEST_ASSERT_EQUAL_UINT8(38, l.seco);
  TEST_ASSERT_EQUAL_UINT8(28, l.critico);
  TEST_ASSERT_EQUAL_UINT8(25, arseco::limiaresComCriticoProprio(Perfil::QuartoCrianca, 90).critico);
}

void test_histerese() {
  const auto l = arseco::limiaresDe(Perfil::QuartoCrianca);
  TEST_ASSERT_EQUAL(Estado::Critico,
                    arseco::estadoComHisterese(Estado::Critico, l, leitura(27, 6)));
  TEST_ASSERT_NOT_EQUAL(Estado::Critico,
                        arseco::estadoComHisterese(Estado::Critico, l, leitura(40, 0)));
  TEST_ASSERT_EQUAL(Estado::Critico,
                    arseco::estadoComHisterese(Estado::Confortavel, l, leitura(20, 6)));
  TEST_ASSERT_EQUAL(Estado::SemLeitura,
                    arseco::estadoComHisterese(Estado::Critico, l, leitura(60, 0, 300, false)));
}

void test_bandas_supervisao_e_umidade() {
  TEST_ASSERT_EQUAL(Banda::Falha, arseco::bandaSupervisao(300));
  TEST_ASSERT_EQUAL(Banda::Integro, arseco::bandaSupervisao(301));
  TEST_ASSERT_EQUAL(Banda::Integro, arseco::bandaSupervisao(3300));
  TEST_ASSERT_EQUAL(Banda::Falha, arseco::bandaSupervisao(3301));
  TEST_ASSERT_EQUAL_INT(50, arseco::umidadeDoAdc(1800));
  TEST_ASSERT_EQUAL_INT(100, arseco::umidadeDoAdc(3300));
  TEST_ASSERT_EQUAL_INT(-1, arseco::umidadeDoAdc(100));
}

void test_temperatura_termistor() {
  TEST_ASSERT_EQUAL_INT(200, arseco::temperaturaX10DoAdc(1800));
  TEST_ASSERT_EQUAL_INT(350, arseco::temperaturaX10DoAdc(2600));
  TEST_ASSERT_EQUAL_INT(275, arseco::temperaturaX10DoAdc(2200));
  TEST_ASSERT_EQUAL_INT(-999, arseco::temperaturaX10DoAdc(2200, 1800, 1850));
}

void test_nomes_e_severidade() {
  TEST_ASSERT_EQUAL_STRING("confortavel", arseco::nomeEstado(Estado::Confortavel));
  TEST_ASSERT_EQUAL_STRING("critico", arseco::nomeEstado(Estado::Critico));
  TEST_ASSERT_EQUAL_STRING("sem-leitura", arseco::nomeEstado(Estado::SemLeitura));
  TEST_ASSERT_EQUAL_UINT8(0, arseco::severidade(Estado::Confortavel));
  TEST_ASSERT_EQUAL_UINT8(3, arseco::severidade(Estado::Critico));
  TEST_ASSERT_EQUAL_UINT8(2, arseco::severidade(Estado::SemLeitura));
}

void test_relogio_com_volta() {
  TEST_ASSERT_EQUAL_UINT32(20, arseco::decorridoMs(0xFFFFFFF6u, 10u));
  TEST_ASSERT_EQUAL_UINT32(500, arseco::decorridoMs(1000, 1500));
}

void test_token() {
  TEST_ASSERT_TRUE(arseco::tokenConfere("token-longo-de-teste-123",
                                        "token-longo-de-teste-123"));
  TEST_ASSERT_FALSE(arseco::tokenConfere("token-longo-de-teste-123",
                                         "token-longo-de-teste-124"));
  TEST_ASSERT_FALSE(arseco::tokenConfere("curto", "curto"));
  TEST_ASSERT_FALSE(arseco::tokenConfere(nullptr, "token-longo-de-teste-123"));
}

void test_entrada_token_malformada() {
  TEST_ASSERT_TRUE(arseco::entradaTokenValida("token-longo-de-teste-123"));
  TEST_ASSERT_FALSE(arseco::entradaTokenValida(nullptr));
  TEST_ASSERT_FALSE(arseco::entradaTokenValida(""));
  TEST_ASSERT_FALSE(arseco::entradaTokenValida("curto-demais-15"));
  TEST_ASSERT_FALSE(arseco::entradaTokenValida("token com espaco aqui"));
  char gigante[300];
  for (int i = 0; i < 299; i++) gigante[i] = 'a';
  gigante[299] = '\0';
  TEST_ASSERT_FALSE(arseco::entradaTokenValida(gigante));
  TEST_ASSERT_FALSE(arseco::tokenConfere("token-longo-de-teste-123", gigante));
}

void test_url_local() {
  TEST_ASSERT_TRUE(arseco::urlLocalSegura("http://192.168.1.50:8080/arseco"));
  TEST_ASSERT_TRUE(arseco::urlLocalSegura("http://10.0.0.8/hook"));
  TEST_ASSERT_FALSE(arseco::urlLocalSegura("http://8.8.8.8/hook"));
  TEST_ASSERT_FALSE(arseco::urlLocalSegura("https://192.168.1.50/hook"));
  TEST_ASSERT_FALSE(arseco::urlLocalSegura("http://evil.example.com/hook"));
  TEST_ASSERT_FALSE(arseco::urlLocalSegura(nullptr));
  TEST_ASSERT_FALSE(arseco::ipv4Privado(172, 32, 0, 1));
}

int main(int, char**) {
  UNITY_BEGIN();
  RUN_TEST(test_limiares_crianca);
  RUN_TEST(test_confortavel_umido_e_seco);
  RUN_TEST(test_muito_seco_e_critico);
  RUN_TEST(test_mesma_umidade_perfis_diferentes);
  RUN_TEST(test_sem_leitura_nunca_confortavel);
  RUN_TEST(test_limiar_proprio);
  RUN_TEST(test_histerese);
  RUN_TEST(test_bandas_supervisao_e_umidade);
  RUN_TEST(test_temperatura_termistor);
  RUN_TEST(test_nomes_e_severidade);
  RUN_TEST(test_relogio_com_volta);
  RUN_TEST(test_token);
  RUN_TEST(test_entrada_token_malformada);
  RUN_TEST(test_url_local);
  return UNITY_END();
}
