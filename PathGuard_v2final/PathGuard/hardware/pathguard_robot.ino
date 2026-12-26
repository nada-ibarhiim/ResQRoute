/*
 * PathGuard: Proactive Side-Bay Corridor Reservation Firmware (v2.0)
 * Target Board: ESP32 DevKit V1 (Dual-Robot Peer Telemetry via ESP-NOW + USB WebSerial)
 * Author: Nada Ibrahim Sayed, Innovation University
 *
 * Tabletop Scale Mode: 1.0 simulation meter = 0.10 physical meters (3.0 m tabletop track)
 * Full Scale Mode:     1.0 simulation meter = 1.00 physical meter  (30.0 m hospital corridor)
 */

#include <Arduino.h>
#include <WiFi.h>
#include <esp_now.h>

// ===================== CONFIGURATION =====================
// Set ROLE_URGENT (0) for Pharmacy Urgent Robot (U: 0m -> 30m)
// Set ROLE_NORMAL (1) for Ward Normal Robot     (N: 30m -> 0m)
#define ROLE_URGENT 0
#define ROLE_NORMAL 1
#define ROBOT_ROLE  ROLE_NORMAL

// Scale factor: 0.10 = 3m tabletop demo track, 1.00 = 30m hospital corridor
const float SCALE_METERS = 0.10f;
const float CORRIDOR_LEN = 30.0f;
const float BAY_1_POS    = 10.0f;
const float BAY_2_POS    = 20.0f;
const float BAY_TOL      = 0.6f;

// ===================== PINOUT (ESP32 DevKit V1) =====================
// L298N / TB6612FNG Dual Motor Driver
const int PIN_ENA = 25;  // Left Motor PWM
const int PIN_IN1 = 26;
const int PIN_IN2 = 27;
const int PIN_ENB = 14;  // Right Motor PWM
const int PIN_IN3 = 12;
const int PIN_IN4 = 13;

// HC-SR04 Ultrasonic Pedestrian Sensor
const int PIN_TRIG = 5;
const int PIN_ECHO = 18;

// Wheel Encoder Pulse Input & Patient Confirm Button
const int PIN_ENC_L   = 34;
const int PIN_BTN_ID  = 35;
const int PIN_LED_NET = 2;   // Onboard Blue LED: Telemetry / Bay status

// Broadcast MAC for peer-to-peer ESP-NOW telemetry
uint8_t BROADCAST_MAC[6] = {0xFF, 0xFF, 0xFF, 0xFF, 0xFF, 0xFF};

// ===================== DATA STRUCTURES =====================
typedef struct __attribute__((packed)) {
  uint8_t  role;       // 0 = Urgent, 1 = Normal
  float    posMeters;  // Virtual corridor meters [0..30]
  uint8_t  yielding;   // 1 if holding in side bay
  uint32_t seq;
} PathGuardPacket;

enum PolicyMode {
  POLICY_URGENT_FIRST = 1,
  POLICY_PATHGUARD = 2,
  POLICY_PATHGUARD_SAFE = 3
};

// ===================== STATE =====================
volatile uint32_t encoderTicks = 0;
const float METERS_PER_TICK = 0.015f; // Calibrate to wheel circumference

PolicyMode activePolicy = POLICY_PATHGUARD_SAFE;
bool missionActive = false;
bool patientConfirmed = false;
bool simulatedOutage = false;

float myPos = (ROBOT_ROLE == ROLE_URGENT) ? 0.0f : CORRIDOR_LEN;
float peerSeenPos = 0.0f;
unsigned long peerSeenMs = 0;
float sigmaNoise = 1.5f; // Worst-case localization uncertainty (m)

uint32_t txSeq = 0;
unsigned long lastTelemetryMs = 0;
unsigned long lastControlMs = 0;
int lastFrontCm = 200;

void IRAM_ATTR onEncoderPulse() {
  encoderTicks++;
}

// ===================== MOTOR HELPERS =====================
void setMotors(int leftPwm, int rightPwm) {
  auto driveSide = [](int pwmPin, int inA, int inB, int spd) {
    int mag = constrain(abs(spd), 0, 255);
    if (spd > 0) {
      digitalWrite(inA, HIGH);
      digitalWrite(inB, LOW);
    } else if (spd < 0) {
      digitalWrite(inA, LOW);
      digitalWrite(inB, HIGH);
    } else {
      digitalWrite(inA, LOW);
      digitalWrite(inB, LOW);
    }
    analogWrite(pwmPin, mag);
  };
  driveSide(PIN_ENA, PIN_IN1, PIN_IN2, leftPwm);
  driveSide(PIN_ENB, PIN_IN3, PIN_IN4, rightPwm);
}

int readUltrasonicCm() {
  digitalWrite(PIN_TRIG, LOW);
  delayMicroseconds(2);
  digitalWrite(PIN_TRIG, HIGH);
  delayMicroseconds(10);
  digitalWrite(PIN_TRIG, LOW);
  long dur = pulseIn(PIN_ECHO, HIGH, 18000);
  if (dur == 0) return 200;
  return (int)(dur * 0.034f / 2.0f);
}

// ===================== ESP-NOW CALLBACKS =====================
void onTelemetryRecv(const uint8_t *mac, const uint8_t *data, int len) {
  if (simulatedOutage || len != sizeof(PathGuardPacket)) return;
  PathGuardPacket pkt;
  memcpy(&pkt, data, sizeof(pkt));
  if (pkt.role != ROBOT_ROLE) {
    peerSeenPos = pkt.posMeters;
    peerSeenMs = millis();
  }
}

void sendEspNowState(bool isYielding) {
  if (simulatedOutage) return;
  PathGuardPacket pkt;
  pkt.role = ROBOT_ROLE;
  pkt.posMeters = myPos;
  pkt.yielding = isYielding ? 1 : 0;
  pkt.seq = ++txSeq;
  esp_now_send(BROADCAST_MAC, (uint8_t *)&pkt, sizeof(pkt));
}

// ===================== PATHGUARD DECISION CORE =====================
bool isNearSideBay(float pos) {
  return (fabs(pos - BAY_1_POS) < BAY_TOL) || (fabs(pos - BAY_2_POS) < BAY_TOL);
}

bool shouldHoldInBay() {
  if (ROBOT_ROLE != ROLE_NORMAL) return false;
  if (activePolicy < POLICY_PATHGUARD) return false;
  if (peerSeenMs == 0) return false;

  // Check if Urgent has already passed Normal
  if (peerSeenPos >= myPos) return false;
  if (!isNearSideBay(myPos)) return false;

  float dtSec = (millis() - peerSeenMs) / 1000.0f;
  float estUrgent = peerSeenPos;
  if (activePolicy == POLICY_PATHGUARD_SAFE) {
    // PathGuard Safe bound: est = seen + (t - seenT) + 2 * noise
    estUrgent += dtSec + (2.0f * sigmaNoise);
  }
  float gap = max(0.0f, myPos - 10.0f - estUrgent);
  return gap < 12.0f;
}

// ===================== WEBSERIAL COMMAND PARSER =====================
void handleSerialCommands() {
  if (!Serial.available()) return;
  String cmd = Serial.readStringUntil('\n');
  cmd.trim();

  if (cmd == "START") {
    missionActive = true;
    patientConfirmed = false;
  } else if (cmd == "STOP") {
    missionActive = false;
    setMotors(0, 0);
  } else if (cmd == "RESET") {
    missionActive = false;
    encoderTicks = 0;
    myPos = (ROBOT_ROLE == ROLE_URGENT) ? 0.0f : CORRIDOR_LEN;
    setMotors(0, 0);
  } else if (cmd == "CONFIRM_ID") {
    patientConfirmed = true;
  } else if (cmd == "OUTAGE_ON") {
    simulatedOutage = true;
  } else if (cmd == "OUTAGE_OFF") {
    simulatedOutage = false;
  } else if (cmd.startsWith("POLICY:")) {
    String p = cmd.substring(7);
    if (p == "urgent_first") activePolicy = POLICY_URGENT_FIRST;
    else if (p == "pathguard") activePolicy = POLICY_PATHGUARD;
    else activePolicy = POLICY_PATHGUARD_SAFE;
  }
}

void emitWebSerialTelemetry(const char *stateLabel, bool yielding, int pwmL, int pwmR) {
  bool outageActive = simulatedOutage || (peerSeenMs > 0 && (millis() - peerSeenMs > 3000));
  Serial.printf(
    "{\"id\":\"%s\",\"pos\":%.2f,\"peer\":%.2f,\"yielding\":%s,\"outage\":%s,"
    "\"dist_cm\":%d,\"pwm_l\":%d,\"pwm_r\":%d,\"confirmed\":%s,\"state\":\"%s\"}\n",
    ROBOT_ROLE == ROLE_URGENT ? "U" : "N",
    myPos,
    peerSeenPos,
    yielding ? "true" : "false",
    outageActive ? "true" : "false",
    lastFrontCm,
    pwmL,
    pwmR,
    patientConfirmed ? "true" : "false",
    stateLabel
  );
}

// ===================== SETUP & LOOP =====================
void setup() {
  Serial.begin(115200);
  pinMode(PIN_ENA, OUTPUT);
  pinMode(PIN_IN1, OUTPUT);
  pinMode(PIN_IN2, OUTPUT);
  pinMode(PIN_ENB, OUTPUT);
  pinMode(PIN_IN3, OUTPUT);
  pinMode(PIN_IN4, OUTPUT);
  pinMode(PIN_TRIG, OUTPUT);
  pinMode(PIN_ECHO, INPUT);
  pinMode(PIN_ENC_L, INPUT_PULLUP);
  pinMode(PIN_BTN_ID, INPUT_PULLUP);
  pinMode(PIN_LED_NET, OUTPUT);

  attachInterrupt(digitalPinToInterrupt(PIN_ENC_L), onEncoderPulse, RISING);

  WiFi.mode(WIFI_STA);
  if (esp_now_init() == ESP_OK) {
    esp_now_register_recv_cb(onTelemetryRecv);
    esp_now_peer_info_t peerInfo = {};
    memcpy(peerInfo.peer_addr, BROADCAST_MAC, 6);
    peerInfo.channel = 0;
    peerInfo.encrypt = false;
    esp_now_add_peer(&peerInfo);
  }
}

void loop() {
  handleSerialCommands();
  if (digitalRead(PIN_BTN_ID) == LOW) patientConfirmed = true;

  unsigned long now = millis();
  if (now - lastControlMs >= 50) {
    lastControlMs = now;
    lastFrontCm = readUltrasonicCm();

    // Update virtual corridor position from encoder ticks
    float traveledVirtual = (encoderTicks * METERS_PER_TICK) / SCALE_METERS;
    myPos = (ROBOT_ROLE == ROLE_URGENT)
              ? min(CORRIDOR_LEN, traveledVirtual)
              : max(0.0f, CORRIDOR_LEN - traveledVirtual);

    bool yielding = false;
    const char *stateLabel = "IDLE";
    int pwm = 0;

    if (missionActive) {
      bool reachedGoal = (ROBOT_ROLE == ROLE_URGENT) ? (myPos >= CORRIDOR_LEN) : (myPos <= 0.0f);
      if (reachedGoal) {
        stateLabel = patientConfirmed ? "DELIVERED" : "VERIFY_ID";
        pwm = 0;
      } else if (lastFrontCm < 25) {
        stateLabel = "PEDESTRIAN_WAIT";
        pwm = 0;
      } else if (shouldHoldInBay()) {
        yielding = true;
        stateLabel = "YIELDING_IN_BAY";
        pwm = 0;
      } else {
        stateLabel = "CRUISING";
        pwm = 175;
      }
    }

    setMotors(pwm, pwm);
    digitalWrite(PIN_LED_NET, yielding ? HIGH : LOW);

    if (now - lastTelemetryMs >= 100) {
      lastTelemetryMs = now;
      sendEspNowState(yielding);
      emitWebSerialTelemetry(stateLabel, yielding, pwm, pwm);
    }
  }
}
