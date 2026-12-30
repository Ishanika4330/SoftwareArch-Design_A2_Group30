# Software Architecture & Design Assignment 2 (Group 30)

Integrated client-side web prototype for **PPDK** (Pertubuhan Pemulihan Dalam Komuniti) USM.

## How to Run
1. Keep all project files in the same folder with `index.html` at the root.
2. **Quick run (double-click):** Open `index.html` directly in any modern browser (Chrome, Edge, Brave, Firefox, or Safari).
3. **Local server (optional):**
   - **VS Code:** Open the folder and launch with the **Live Server** extension.
   - **Terminal:** Run `python -m http.server 8000` inside this folder and visit `http://localhost:8000`.

## Project Structure
All modules sit in the root directory alongside `index.html`:
- `index.html` — Integration shell and inline adapter layer.
- `activities-ui.js` — Learning activities module.
- `child-ui.js` — Learner/child interface.
- `teacher-ui.js` — Teacher dashboard and controls.
- `progress-ui.js` — Teacher progress log and reporting view.
- `storage-helpers.js` — Local storage and persistence helpers.

## Team
- ISHANIKA SIVAKUMAR (26100034) 
- MAANYA PUTTARAJU (26100035) 
- SMERA SHAMSUDDIN MERCHANT (26100036) 
- AREVIN A/L UVARAJAN (24304152) 
- KIRITHARAN A/L ELUMALAI (24303456) 