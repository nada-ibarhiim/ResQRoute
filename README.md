# 🏥 PathGuard – Intelligent Hospital Robot Coordination System

### Proactive Corridor Reservation & 3D Clinical Delivery Simulator

PathGuard is an interactive 3D research and simulation platform designed to improve the coordination of autonomous delivery robots in hospital corridors.

It addresses a critical challenge: **How can two hospital delivery robots safely navigate a narrow, single-lane corridor without creating head-on conflicts or delaying urgent medical deliveries?**

PathGuard introduces a proactive coordination strategy that allows non-urgent robots to wait in designated side bays before conflicts occur, helping prioritize urgent medical deliveries while maintaining safe corridor movement.

---

## 🌟 Project Overview

In hospitals, autonomous robots can transport medications and medical supplies between pharmacies, nursing stations, and patient rooms.

However, narrow corridors create coordination challenges when two robots approach each other from opposite directions.

Traditional reactive strategies may cause unnecessary delays, conflicts, and inefficient movement.

**PathGuard solves this problem through proactive side-bay reservation**, supported by 3D visualization, deterministic Monte Carlo experiments, statistical analysis, and an optional ESP32 hardware prototype.

---

## ✨ Key Features

### 1. Interactive 3D Hospital Simulation
- Real-time 3D hospital corridor visualization.
- Two autonomous delivery robots: Urgent and Normal.
- Pedestrian representation and corridor obstacles.
- Designated passing and waiting side bays.
- Visual representation of robot coordination.

### 2. Clinical Delivery Story
An interactive 10-step clinical workflow demonstrating the complete delivery journey:

- Pharmacy pickup.
- Hospital corridor navigation.
- Pedestrian interaction.
- Wheelchair yielding.
- Patient wristband scanning.
- Nurse confirmation.
- Final bedside delivery.

### 3. Monte Carlo Experiment Lab
A reproducible simulation environment for comparing different robot coordination strategies.

Supported policies:

| Strategy | Description |
|---|---|
| No Priority | Basic coordination with random back-off after a deadlock wait. |
| Urgent First | Reactive priority strategy that allows the non-urgent robot to back off during a head-on encounter. |
| PathGuard | Proactive side-bay reservation before robots meet. |
| PathGuard Safe | PathGuard with additional uncertainty handling for localization noise and communication outages. |

### 4. Statistical Analysis & Visualization

The platform provides interactive statistical charts and performance indicators, including:

- Urgent Mean Delay.
- P95 Urgent Delay.
- Head-on Conflict Rate.
- Urgent Delay Cumulative Distribution Function (CDF).

### 5. Reproducible Experiments
- Deterministic seeded random number generation.
- Configurable simulation scenarios.
- Multiple Monte Carlo trials.
- Real-time experiment recomputation.
- Reproducible JSON and CSV exports.

### 6. ESP32 Hardware Prototype

PathGuard includes an optional hardware integration module based on ESP32 microcontrollers.

Features include:
- ESP32 robot firmware.
- ESP-NOW peer communication.
- Ultrasonic obstacle detection.
- Motor control.
- Encoder-based odometry.
- WebSerial communication.
- Virtual ESP32 emulator for testing without physical hardware.

### 7. Bilingual Interface
- English interface.
- Arabic interface.
- Responsive web layout.

---

## 🧠 How PathGuard Works

The simulated hospital environment uses a 30-meter single-lane corridor with designated side bays at 10-meter and 20-meter positions.

When two robots approach each other:

1. The system identifies the potential corridor conflict.
2. The urgent robot receives movement priority.
3. The non-urgent robot waits in a designated side bay.
4. The urgent robot continues its delivery.
5. The non-urgent robot resumes movement after the corridor becomes available.

This proactive approach aims to reduce unnecessary waiting and improve urgent delivery performance.

---

## 🛠️ Technologies Used

| Technology | Purpose |
|---|---|
| HTML5 | Application structure |
| CSS3 | Interface design and responsive styling |
| JavaScript | Simulation logic and application functionality |
| Three.js (r128) | Interactive 3D visualization |
| Node.js | Local HTTP server and simulation API |
| Canvas API | Statistical charts and 2D simulation replay |
| ESP32 / C++ | Optional physical robot prototype |
| WebSerial API | Browser-to-microcontroller communication |
| Node.js Test Runner | Automated testing |

---

## 📁 Project Structure

```text
PathGuard/
│
├── index.html
├── package.json
├── server.js
├── favicon.svg
├── manifest.webmanifest
│
├── css/
│   └── style.css
│
├── js/
│   ├── engine.js
│   ├── scene3d.js
│   ├── charts.js
│   ├── lab.js
│   ├── hardware.js
│   └── i18n.js
│
├── libs/
│   ├── three.min.js
│   ├── EffectComposer.js
│   ├── RenderPass.js
│   ├── ShaderPass.js
│   ├── CopyShader.js
│   ├── UnrealBloomPass.js
│   └── LuminosityHighPassShader.js
│
├── hardware/
│   ├── pathguard_robot.ino
│   └── README.md
│
└── tests/
    └── engine.test.js
```

---

## 🚀 Getting Started

### Prerequisites

- Node.js 18 or later.
- npm.
- Google Chrome or Microsoft Edge.

### 1. Clone the Repository

```bash
git clone https://github.com/nada-ibarhiim/ResQRoute.git
```

### 2. Navigate to the Project Directory

```bash
cd ResQRoute
```

### 3. Start the Application

```bash
npm start
```

### 4. Open the Application

Visit:

```text
http://127.0.0.1:3000
```

The application also supports direct offline use by opening `index.html` in a modern browser.

---

## 🧪 Automated Testing

PathGuard includes automated tests for the simulation engine.

Run:

```bash
npm test
```

The tests cover:
- Deterministic simulation behavior.
- Single-robot traversal boundaries.
- PathGuard conflict guarantees.
- Delay-related simulation properties.

---

## 📊 Simulation Model

The experimental environment uses the following parameters:

| Parameter | Value |
|---|---|
| Corridor Length | 30 meters |
| Side Bay Positions | 10 m and 20 m |
| Robot Speed | 1 m/s |
| Dispatch Time Range | 0–25 seconds |
| Pedestrian Blockage Duration | 3–8 seconds |
| Simulation Type | Deterministic Seeded Monte Carlo |

The experiment supports different environmental conditions, including:

- Quiet corridor.
- Busy corridor.
- Localization position errors.
- Communication link outages.
- Combined localization errors and communication outages.

---

## 🔬 Research & Simulation Scope

PathGuard is a research-oriented simulation and demonstration platform.

All experimental results are generated through deterministic seeded Monte Carlo simulations.

The current web simulation does not use real hospital records, patient data, or live hospital telemetry.

The ESP32 hardware module provides an optional physical prototype integration pathway.

Simulation results should not be interpreted as clinical validation or evidence of deployment in a real hospital environment.

---

## 🔮 Future Improvements

Potential future developments include:

- Multi-robot coordination.
- Advanced dynamic route planning.
- Real-world hospital testing.
- Improved obstacle detection.
- Integration with hospital management systems.
- Expanded hardware experimentation.

---

## 👩‍💻 Author

**Nada Ibrahim Sayed**

Computer Science and Information Systems  
Innovation University

---

## 📄 License

This project is licensed under the MIT License.
