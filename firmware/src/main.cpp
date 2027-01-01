// Ar Seco no Quarto: firmware ESP32.
// Sensor analogico de umidade no quarto (banda fora do esperado e
// cabo rompido, curto ou desconectado: sem leitura, nunca ar
// confortavel) e termistor para a temperatura. A umidade e as horas
// seguidas abaixo do limiar sao cruzadas com o perfil de quem dorme
// ali: LED por estado, buzzer em muito seco, critico e sem leitura,
// botao reconhece e silencia, pagina na rede local com token para
// reconhecer/silenciar e avisar no celular. Sem secrets.h: modo
// offline, sem credencial padrao. OTA desligado (docs/FIRMWARE.md).
// Watchdog ligado. Sem bancada HIL fisica nesta entrega: logica
// provada em teste Unity no host e no simulador da pagina.
#include <Arduino.h>
#include "esp09_guard.h"
#include "esp09_ota.h"
#include <Preferences.h>
#include <esp_system.h>
#include <esp_task_wdt.h>

#include "arseco.h"

#if __has_include("secrets.h")
#include "secrets.h"
#define AR_SECO_TEM_REDE 1
#include <HTTPClient.h>
#include <WebServer.h>
#include <WiFi.h>
#else
#define AR_SECO_TEM_REDE 0
#endif

#ifndef AR_SECO_PERFIL
#define AR_SECO_PERFIL 0  // 0 crianca, 1 idoso, 2 doenca respiratoria, 3 casa de repouso, 4 escola/creche, 5 outro
#endif
#ifndef AR_SECO_CRITICO
#define AR_SECO_CRITICO 0  // 0 = limiar critico padrao do perfil; 5 a 60 = proprio
#endif
#ifndef AR_SECO_ADC20
#define AR_SECO_ADC20 1800  // termistor medido a 20 graus, calibrar na bancada
#endif
#ifndef AR_SECO_ADC35
#define AR_SECO_ADC35 2600  // termistor medido a 35 graus, calibrar na bancada
#endif

namespace {

constexpr int kPinoTempAdc = 34;   // termistor do quarto (somente entrada)
constexpr int kPinoUmidadeAdc = 35;  // sensor de umidade (somente entrada)
constexpr int kPinoBotao = 26;       // botao de reconhecimento, INPUT_PULLUP
constexpr int kPinoLedVerde = 25;
constexpr int kPinoLedAmarelo = 33;
constexpr int kPinoLedVermelho = 32;
constexpr int kPinoBuzzer = 14;
constexpr uint32_t kAvaliacaoMs = 500;  // avalia 2x por segundo
constexpr uint32_t kHoraMs = 3600000UL;
constexpr uint32_t kSilencioMs = 30UL * 60UL * 1000UL;
constexpr uint32_t kFalhaSustentadaMs = 2000;

Preferences prefs;
arseco::Persistido persistido;
arseco::Estado estadoAtual = arseco::Estado::SemLeitura;
arseco::Limiares limiares = arseco::limiaresComCriticoProprio(
    static_cast<arseco::Perfil>(AR_SECO_PERFIL), AR_SECO_CRITICO);
uint8_t umidadePctAtual = 0;
int16_t temperaturaX10Atual = 250;
uint16_t horasAbaixoAtual = 0;
uint32_t abaixoDesdeMs = 0;
bool abaixoDoLimiar = false;
uint32_t ultimaAvaliacaoMs = 0;
uint32_t ultimoBipMs = 0;
uint32_t silencioAteMs = 0;
uint32_t falhaDesdeMs = 0;
bool emFalha = true;
bool botaoAnterior = true;
uint32_t botaoDesdeMs = 0;

#if AR_SECO_TEM_REDE
WebServer servidor(80);
bool redeNoAr = false;
#endif

void salvar() {
  prefs.putUChar("menor", persistido.menorUmidade);
  prefs.putUInt("alertas", persistido.alertas);
  prefs.putUInt("reconh", persistido.reconhecimentos);
  prefs.putUInt("estado", persistido.ultimoEstado);
}

void reconhecer(uint32_t agora) {
  persistido.reconhecimentos++;
  silencioAteMs = agora + kSilencioMs;
  salvar();
  Serial.println("alerta reconhecido: buzzer silenciado por 30 min");
}

void aplicarSaidas(uint32_t agora) {
  const uint8_t sev = arseco::severidade(estadoAtual);
  digitalWrite(kPinoLedVerde, sev == 0 ? HIGH : LOW);
  digitalWrite(kPinoLedAmarelo, sev == 1 ? HIGH : LOW);
  digitalWrite(kPinoLedVermelho, sev >= 2 ? HIGH : LOW);
  const bool silenciado = silencioAteMs != 0 &&
      static_cast<int32_t>(silencioAteMs - agora) > 0;
  if (sev >= 2 && !silenciado &&
      arseco::decorridoMs(ultimoBipMs, agora) >= 5000) {
    ultimoBipMs = agora;
    const int frequencia = estadoAtual == arseco::Estado::Critico
        ? 2200
        : (estadoAtual == arseco::Estado::SemLeitura ? 1200 : 1600);
    tone(kPinoBuzzer, frequencia, 180);
  }
}

#if AR_SECO_TEM_REDE
bool autorizado() {
  const String token = servidor.header("X-Ar-Seco-Token");
  return arseco::tokenConfere(AR_SECO_TOKEN, token.c_str());
}

String jsonStatus(uint32_t agora) {
  String json = "{";
  json += "\"estado\":\""; json += arseco::nomeEstado(estadoAtual); json += "\",";
  json += "\"umidade_pct\":"; json += String(umidadePctAtual); json += ",";
  json += "\"temperatura_x10\":"; json += String(temperaturaX10Atual); json += ",";
  json += "\"horas_abaixo_limiar\":"; json += String(horasAbaixoAtual); json += ",";
  json += "\"menor_umidade_pct\":"; json += String(persistido.menorUmidade); json += ",";
  json += "\"limiar_critico_pct\":"; json += String(limiares.critico); json += ",";
  json += "\"alertas\":"; json += String(persistido.alertas); json += ",";
  json += "\"reconhecimentos\":"; json += String(persistido.reconhecimentos);
  json += ",\"uptime_ms\":"; json += String(agora);
  json += "}";
  return json;
}

void enviarWebhookSeConfigurado() {
#ifdef AR_SECO_WEBHOOK_URL
  if (!arseco::urlLocalSegura(AR_SECO_WEBHOOK_URL)) {
    Serial.println("webhook recusado: endereco nao e privado/local");
    return;
  }
  HTTPClient http;
  http.setTimeout(3000);
  if (http.begin(AR_SECO_WEBHOOK_URL)) {
    http.addHeader("Content-Type", "application/json");
    http.addHeader("X-Ar-Seco-Token", AR_SECO_TOKEN);
    http.POST(jsonStatus(millis()));
    http.end();
  }
#endif
}

void iniciarRede() {
  WiFi.mode(WIFI_STA);
  WiFi.begin(AR_SECO_WIFI_SSID, AR_SECO_WIFI_SENHA);
  const uint32_t limite = millis() + 20000;
  while (WiFi.status() != WL_CONNECTED &&
         static_cast<int32_t>(limite - millis()) > 0) {
    delay(250);
    esp_task_wdt_reset();
  }
  if (WiFi.status() != WL_CONNECTED) {
    Serial.println("sem Wi-Fi: seguindo offline (LED, buzzer, botao)");
    return;
  }
  redeNoAr = true;
  const char* cabecalhos[] = {"X-Ar-Seco-Token"};
  servidor.collectHeaders(cabecalhos, 1);
  servidor.on("/status", HTTP_GET, []() {
    servidor.send(200, "application/json", jsonStatus(millis()));
  });
  servidor.on("/", HTTP_GET, []() {
    String html = "<!doctype html><html lang=\"pt-BR\"><meta charset=\"utf-8\">"
                  "<meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">"
                  "<title>Ar Seco no Quarto</title><h1>Ar Seco no Quarto</h1><p>Estado: ";
    html += arseco::nomeEstado(estadoAtual);
    html += "</p><p>Umidade: ";
    html += String(umidadePctAtual);
    html += "%. Horas abaixo do limiar: ";
    html += String(horasAbaixoAtual);
    html += ". Menor umidade registrada: ";
    html += String(persistido.menorUmidade);
    html += "%.</p><p>Para reconhecer ou silenciar, use POST com o cabecalho X-Ar-Seco-Token.</p></html>";
    servidor.send(200, "text/html; charset=utf-8", html);
  });
  servidor.on("/reconhecer", HTTP_POST, []() {
    if (!autorizado()) { servidor.send(401, "application/json", "{\"erro\":\"token\"}"); return; }
    reconhecer(millis());
    servidor.send(200, "application/json", jsonStatus(millis()));
  });
  servidor.on("/silenciar", HTTP_POST, []() {
    if (!autorizado()) { servidor.send(401, "application/json", "{\"erro\":\"token\"}"); return; }
    silencioAteMs = millis() + kSilencioMs;
    servidor.send(200, "application/json", "{\"silenciado_minutos\":30}");
  });
  servidor.onNotFound([]() { servidor.send(404, "application/json", "{\"erro\":\"nao-encontrado\"}"); });
  servidor.begin();
  Serial.print("rede local no ar: http://");
  Serial.println(WiFi.localIP());
}
#endif  // AR_SECO_TEM_REDE

// Le o sensor de umidade e o termistor: umidade em % na banda
// integra, temperatura em decimos de grau e falha sustentada fora
// da banda de supervisao.
void amostrarSensores(uint32_t agora) {
  const int leituraUmidade = analogRead(kPinoUmidadeAdc);
  if (arseco::bandaSupervisao(leituraUmidade) == arseco::Banda::Falha) {
    if (!emFalha) {
      emFalha = true;
      falhaDesdeMs = agora;
    }
  } else {
    emFalha = false;
    const int umidade = arseco::umidadeDoAdc(leituraUmidade);
    umidadePctAtual = umidade < 0 ? 0 : static_cast<uint8_t>(umidade);
  }
  const int tempX10 = arseco::temperaturaX10DoAdc(
      analogRead(kPinoTempAdc), AR_SECO_ADC20, AR_SECO_ADC35);
  if (tempX10 != -999) temperaturaX10Atual = static_cast<int16_t>(tempX10);
}

// A cada 500 ms: conta as horas seguidas abaixo do limiar seco,
// grava a menor umidade e classifica com histerese. Falha
// sustentada vira sem leitura, nunca ar confortavel.
void avaliar(uint32_t agora) {
  const bool leituraOk =
      !(emFalha && arseco::decorridoMs(falhaDesdeMs, agora) >= kFalhaSustentadaMs);
  if (leituraOk && umidadePctAtual <= limiares.seco) {
    if (!abaixoDoLimiar) {
      abaixoDoLimiar = true;
      abaixoDesdeMs = agora;
    }
    const uint32_t horas = arseco::decorridoMs(abaixoDesdeMs, agora) / kHoraMs;
    horasAbaixoAtual = static_cast<uint16_t>(horas > 600 ? 600 : horas);
  } else if (leituraOk) {
    abaixoDoLimiar = false;
    horasAbaixoAtual = 0;
  }
  if (leituraOk && umidadePctAtual < persistido.menorUmidade) {
    persistido.menorUmidade = umidadePctAtual;
    salvar();
  }
  const arseco::Leitura leitura{umidadePctAtual, horasAbaixoAtual,
                                temperaturaX10Atual, leituraOk};
  const arseco::Estado novo =
      arseco::estadoComHisterese(estadoAtual, limiares, leitura);
  if (novo != estadoAtual) {
    estadoAtual = novo;
    persistido.ultimoEstado = static_cast<uint32_t>(novo);
    if (arseco::severidade(novo) >= 2) persistido.alertas++;
    salvar();
    Serial.print("estado: ");
    Serial.print(arseco::nomeEstado(novo));
    Serial.print(" umidade_pct=");
    Serial.print(umidadePctAtual);
    Serial.print(" horas_abaixo=");
    Serial.print(horasAbaixoAtual);
    Serial.print(" temperatura_x10=");
    Serial.println(temperaturaX10Atual);
#if AR_SECO_TEM_REDE
    if (redeNoAr && arseco::severidade(novo) >= 2) enviarWebhookSeConfigurado();
#endif
  }
  aplicarSaidas(agora);
}

}  // namespace

// ESP-09 (2026-12-21): sequencia monotonica de versao persistida em
// NVS (anti-rollback). Downgrade detectado na partida fica registrado
// e sinalizado; a recusa na instalacao exige OTA assinado A/B e
// secure boot em hardware, aberto nomeado em docs/ESPECIALISTAS.md.
// O alerta local nunca e desligado por isto: aparelho de seguranca
// mudo e pior que aparelho em versao antiga sinalizada.
static constexpr uint32_t kFirmwareSeqEsp09 = 2;
static bool g_downgrade_detectado_esp09 = false;
static void VerificarAntiRollbackEsp09() {
  Preferences prefs_esp09;
  prefs_esp09.begin("esp09", false);
  const uint32_t persistida = prefs_esp09.getUInt("fw_seq", 0);
  if (arseco::DecidirVersao(kFirmwareSeqEsp09, persistida) ==
      arseco::DecisaoVersao::kDowngradeRecusado) {
    g_downgrade_detectado_esp09 = true;
    Serial.println("ESP-09: downgrade recusado, sequencia persistida maior");
  }
  // A sequencia persistida so avanca na confirmacao de saude da
  // imagem (Esp09OtaSaudeTick no loop): imagem nova que nao
  // confirma retorna a anterior sem virar downgrade.
  prefs_esp09.end();
  Serial.printf("ESP-09: sequencia %u, downgrade detectado: %s\n",
                static_cast<unsigned>(kFirmwareSeqEsp09),
                g_downgrade_detectado_esp09 ? "sim" : "nao");
}

void setup() {
  VerificarAntiRollbackEsp09();
  Serial.begin(115200);
  // Motivo do ultimo reinicio (ESP-09): brownout, watchdog e panico
  // ficam visiveis no serial, nunca reinicio silencioso sem causa.
  Serial.print("motivo do reinicio (esp_reset_reason): ");
  Serial.println(static_cast<int>(esp_reset_reason()));
  pinMode(kPinoBotao, INPUT_PULLUP);
  pinMode(kPinoLedVerde, OUTPUT);
  pinMode(kPinoLedAmarelo, OUTPUT);
  pinMode(kPinoLedVermelho, OUTPUT);
  pinMode(kPinoBuzzer, OUTPUT);
  analogReadResolution(12);

  prefs.begin("arseco", false);
  persistido.menorUmidade = prefs.getUChar("menor", 100);
  persistido.alertas = prefs.getUInt("alertas", 0);
  persistido.reconhecimentos = prefs.getUInt("reconh", 0);
  persistido.ultimoEstado = prefs.getUInt("estado", 5);
  Serial.print("menor umidade gravada (%): ");
  Serial.println(persistido.menorUmidade);

  esp_task_wdt_config_t wdt = {};
  wdt.timeout_ms = 30000;
  wdt.trigger_panic = true;
  esp_task_wdt_init(&wdt);
  esp_task_wdt_add(nullptr);

#if AR_SECO_TEM_REDE
  iniciarRede();
#else
  Serial.println("modo offline (sem secrets.h): LED, buzzer e botao");
#endif
  ultimaAvaliacaoMs = millis();
  falhaDesdeMs = millis();
}

void loop() {
  arseco::ota_aparelho::Esp09OtaSaudeTick(kFirmwareSeqEsp09);
  esp_task_wdt_reset();
  const uint32_t agora = millis();
  amostrarSensores(agora);
  if (arseco::decorridoMs(ultimaAvaliacaoMs, agora) >= kAvaliacaoMs) {
    ultimaAvaliacaoMs = agora;
    avaliar(agora);
  }
  const bool botao = digitalRead(kPinoBotao) == LOW;
  if (botao && !botaoAnterior) botaoDesdeMs = agora;
  if (!botao && botaoAnterior && arseco::decorridoMs(botaoDesdeMs, agora) >= 800) {
    reconhecer(agora);  // segurar 0,8 s: evita toque acidental
  }
  botaoAnterior = botao;
#if AR_SECO_TEM_REDE
  if (redeNoAr) servidor.handleClient();
#endif
  delay(2);
}
