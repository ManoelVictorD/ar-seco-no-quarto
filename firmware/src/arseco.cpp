#include "arseco.h"

#include <cstring>

namespace arseco {

Limiares limiaresDe(Perfil perfil) {
  switch (perfil) {
    case Perfil::QuartoCrianca: return {45, 35, 25, 3};
    case Perfil::QuartoIdoso: return {45, 35, 25, 3};
    case Perfil::DoencaRespiratoria: return {50, 40, 30, 2};
    case Perfil::CasaDeRepouso: return {45, 35, 25, 2};
    case Perfil::EscolaCreche: return {42, 32, 22, 3};
    case Perfil::Outro: return {40, 30, 20, 3};
  }
  return {40, 30, 20, 3};
}

Limiares limiaresComCriticoProprio(Perfil perfil, uint8_t critico) {
  if (critico < 5 || critico > 60) return limiaresDe(perfil);
  return {static_cast<uint8_t>(critico + 20 > 90 ? 90 : critico + 20),
          static_cast<uint8_t>(critico + 10 > 80 ? 80 : critico + 10),
          critico,
          limiaresDe(perfil).horasMinimas};
}

Estado classificarComLimiares(const Limiares& limiares, const Leitura& leitura) {
  if (!leitura.leituraOk) return Estado::SemLeitura;
  const bool persistente = leitura.horasAbaixo >= limiares.horasMinimas;
  if (leitura.umidadePct <= limiares.critico && persistente) return Estado::Critico;
  if (leitura.umidadePct <= limiares.seco && persistente) return Estado::MuitoSeco;
  if (leitura.umidadePct <= limiares.atencao && leitura.horasAbaixo >= 2) {
    return Estado::Seco;
  }
  if (leitura.umidadePct <= limiares.seco && !persistente) return Estado::Seco;
  if (leitura.umidadePct >= 70) return Estado::Umido;
  if (leitura.umidadePct > limiares.atencao) return Estado::Confortavel;
  return Estado::Seco;
}

Estado classificar(Perfil perfil, const Leitura& leitura) {
  return classificarComLimiares(limiaresDe(perfil), leitura);
}

const char* nomeEstado(Estado estado) {
  switch (estado) {
    case Estado::Confortavel: return "confortavel";
    case Estado::Umido: return "umido";
    case Estado::Seco: return "seco";
    case Estado::MuitoSeco: return "muito-seco";
    case Estado::Critico: return "critico";
    case Estado::SemLeitura: return "sem-leitura";
  }
  return "sem-leitura";
}

uint8_t severidade(Estado estado) {
  switch (estado) {
    case Estado::Confortavel: return 0;
    case Estado::Umido: return 1;
    case Estado::Seco: return 1;
    case Estado::MuitoSeco: return 2;
    case Estado::Critico: return 3;
    case Estado::SemLeitura: return 2;
  }
  return 2;
}

Estado estadoComHisterese(Estado anterior, const Limiares& limiares,
                          const Leitura& leitura, uint8_t margem) {
  const Estado atual = classificarComLimiares(limiares, leitura);
  if (atual == Estado::SemLeitura || anterior == Estado::SemLeitura) return atual;
  if (static_cast<uint8_t>(atual) >= static_cast<uint8_t>(anterior)) return atual;
  if (anterior != Estado::Seco && anterior != Estado::MuitoSeco &&
      anterior != Estado::Critico) {
    return atual;
  }
  uint8_t limiarDoAnterior = limiares.atencao;
  if (anterior == Estado::Critico) limiarDoAnterior = limiares.critico;
  if (anterior == Estado::MuitoSeco) limiarDoAnterior = limiares.seco;
  const uint8_t margemOk = margem > 20 ? 20 : margem;
  if (static_cast<int>(leitura.umidadePct) <= limiarDoAnterior + margemOk) {
    return anterior;
  }
  return atual;
}

Banda bandaSupervisao(int leituraAdc) {
  const int l = leituraAdc < 0 ? 0 : (leituraAdc > 4095 ? 4095 : leituraAdc);
  if (l <= 300) return Banda::Falha;
  if (l <= 3300) return Banda::Integro;
  return Banda::Falha;
}

int umidadeDoAdc(int leituraAdc) {
  if (bandaSupervisao(leituraAdc) == Banda::Falha) return -1;
  const int pct = (leituraAdc - 300) * 100 / 3000;
  if (pct < 0) return 0;
  if (pct > 100) return 100;
  return pct;
}

int temperaturaX10DoAdc(int leituraAdc, int adc20, int adc35) {
  int diferenca = adc35 - adc20;
  if (diferenca < 0) diferenca = -diferenca;
  if (diferenca < 100) return -999;
  const int x10 = 200 + (leituraAdc - adc20) * 150 / (adc35 - adc20);
  if (x10 < -200) return -200;
  if (x10 > 600) return 600;
  return x10;
}

uint32_t decorridoMs(uint32_t inicioMs, uint32_t agoraMs) {
  // Aritmetica modular: correta mesmo com a volta dos 32 bits.
  return agoraMs - inicioMs;
}

bool entradaTokenValida(const char* recebido) {
  if (recebido == nullptr) return false;
  size_t tamanho = 0;
  for (const char* p = recebido; *p != '\0'; p++) {
    const unsigned char c = static_cast<unsigned char>(*p);
    if (c < 33 || c > 126) return false;
    tamanho++;
    if (tamanho > 128) return false;
  }
  return tamanho >= 16;
}

bool tokenConfere(const char* esperado, const char* recebido) {
  if (esperado == nullptr || !entradaTokenValida(recebido)) return false;
  const size_t tamEsperado = std::strlen(esperado);
  const size_t tamRecebido = std::strlen(recebido);
  if (tamEsperado == 0 || tamEsperado < 16) return false;
  uint8_t diferenca = (tamEsperado == tamRecebido) ? 0 : 1;
  const size_t maior = tamEsperado > tamRecebido ? tamEsperado : tamRecebido;
  for (size_t i = 0; i < maior; i++) {
    const char a = i < tamEsperado ? esperado[i] : '\0';
    const char b = i < tamRecebido ? recebido[i] : '\0';
    diferenca |= static_cast<uint8_t>(a ^ b);
  }
  return diferenca == 0;
}

bool ipv4Privado(uint8_t a, uint8_t b, uint8_t /*c*/, uint8_t /*d*/) {
  if (a == 10) return true;
  if (a == 172 && b >= 16 && b <= 31) return true;
  if (a == 192 && b == 168) return true;
  if (a == 127) return true;
  return false;
}

bool urlLocalSegura(const char* url) {
  if (url == nullptr) return false;
  const char* prefixo = "http://";
  if (std::strncmp(url, prefixo, 7) != 0) return false;
  const char* host = url + 7;
  unsigned octetos[4] = {0, 0, 0, 0};
  int parte = 0;
  int digitos = 0;
  for (const char* p = host;; p++) {
    if (*p >= '0' && *p <= '9') {
      octetos[parte] = octetos[parte] * 10 + static_cast<unsigned>(*p - '0');
      if (octetos[parte] > 255) return false;
      digitos++;
    } else if (*p == '.' && digitos > 0 && parte < 3) {
      parte++;
      digitos = 0;
    } else if ((*p == ':' || *p == '/' || *p == '\0') && parte == 3 && digitos > 0) {
      break;
    } else {
      return false;
    }
  }
  return ipv4Privado(static_cast<uint8_t>(octetos[0]), static_cast<uint8_t>(octetos[1]),
                     static_cast<uint8_t>(octetos[2]), static_cast<uint8_t>(octetos[3]));
}

}  // namespace arseco
