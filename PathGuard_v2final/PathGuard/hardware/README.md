# PathGuard Hardware Prototype Guide (BOM & Wiring)

This folder contains the physical microcontroller prototype firmware and wiring specifications to demonstrate **PathGuard** live on a 3.0 m tabletop corridor (1:10 scale) or a full 30 m corridor.

## 1. Bill of Materials (Per Robot Unit)
| Component | Qty | Specification / Role | Est. Cost (USD) |
|---|---:|---|---:|
| **ESP32 DevKit V1** | 1 | Wi-Fi + ESP-NOW peer telemetry + USB WebSerial (115200 baud) | \$6.50 |
| **L298N / TB6612FNG Driver** | 1 | Dual H-Bridge DC motor controller | \$2.50 |
| **2WD / 4WD Robot Chassis + TT Motors** | 1 | Differential drive platform with wheel encoder discs | \$14.00 |
| **LM393 Optical Encoder** | 1 | Odometry pulse counter (`GPIO 34`) | \$1.50 |
| **HC-SR04 Ultrasonic Sensor** | 1 | Front pedestrian / obstacle detection (`TRIG=5`, `ECHO=18`) | \$1.50 |
| **0.96" OLED SSD1306 (Optional)** | 1 | Chest display (`New order`, `After you`, `Delivered ✓`) | \$3.00 |
| **Push Button + Li-Ion 2S Battery** | 1 | Patient ID wristband confirm button (`GPIO 35`) + 7.4V pack | \$8.00 |
| **Total per Robot** | — | **Two robots needed for full dual-robot PathGuard demo** | **~\$37.00** |

## 2. ESP32 Wiring Pinout
- **Left Motor (L298N):** `ENA -> GPIO 25`, `IN1 -> GPIO 26`, `IN2 -> GPIO 27`
- **Right Motor (L298N):** `ENB -> GPIO 14`, `IN3 -> GPIO 12`, `IN4 -> GPIO 13`
- **Ultrasonic HC-SR04:** `TRIG -> GPIO 5`, `ECHO -> GPIO 18` *(use 1k/2k voltage divider on ECHO to 3.3V)*
- **Encoder Pulse:** `OUT -> GPIO 34`
- **Patient ID Confirm Button:** `BTN -> GPIO 35` (to `GND`)
- **Status LED:** Onboard `GPIO 2` (lights up when holding inside side bay)

## 3. Flashing & Connecting to PathGuard Web UI
1. Open [`pathguard_robot.ino`](./pathguard_robot.ino) in Arduino IDE (ESP32 Board Manager installed).
2. Flash **Robot U** with `#define ROBOT_ROLE ROLE_URGENT`.
3. Flash **Robot N** with `#define ROBOT_ROLE ROLE_NORMAL`.
4. Connect either robot via USB to your laptop, open **PathGuard Web App** in Chrome or Edge, scroll to **Hardware Prototype & WebSerial Bridge**, and click **Connect ESP32 (WebSerial)**.
5. Even without physical hardware attached, click **Run Virtual ESP32 Prototype** to stream authentic `115200 baud` JSON telemetry frames into the Serial Monitor, Chest OLED previews, and 3D Corridor Twin!
