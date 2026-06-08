# 📅 AppointmentHub — WhatsApp Appointment Reminder System
**Built for: Better Call Centers / El Paso Water Quality LLC**

---

## What It Does
- 📋 **Booking form** — enter customer name, phone, and appointment time
- 💾 **SQLite database** — saves every appointment instantly
- 📱 **WhatsApp / SMS confirmation** — sends a message via Twilio the moment an appointment is booked
- 📊 **Live dashboard** — shows all appointments with status, auto-refreshes every 30s
- ⏰ **BONUS: 1-hour reminder** — cron job runs every minute and auto-sends a reminder when an appointment is less than 1 hour away

---

## Tech Stack
| Layer      | Tool                        |
|------------|-----------------------------|
| Backend    | Node.js + Express           |
| Database   | SQLite (via better-sqlite3) |
| Messaging  | Twilio WhatsApp / SMS       |
| Scheduler  | node-cron                   |
| Frontend   | Vanilla HTML/CSS/JS         |

---

## Setup & Run

### 1. Install dependencies
```bash
cd backend
npm install
```

### 2. Configure Twilio (optional — runs in simulation mode without it)
```bash
cp .env.example .env
# Edit .env with your Twilio credentials
```

**To get Twilio credentials (free trial):**
1. Sign up at https://www.twilio.com/try-twilio
2. Get your Account SID and Auth Token from the Console
3. For WhatsApp: join the sandbox at https://console.twilio.com/us1/develop/sms/try-it-out/whatsapp-learn
4. Set `TWILIO_FROM=whatsapp:+14155238886` (sandbox) or your SMS number

### 3. Start the server
```bash
cd backend
node server.js
```

### 4. Open the app
Visit → **http://localhost:3001**

---

## How Data Flows

```
User fills form
      ↓
POST /api/appointments
      ↓
Save to SQLite DB
      ↓
Twilio API → WhatsApp/SMS confirmation sent to customer
      ↓
Dashboard polls GET /api/appointments (live, every 30s)
      ↓
Cron job (every 1 min) checks for appts within 1 hour → sends reminder
```

---

## API Endpoints

| Method | Endpoint                  | Description              |
|--------|---------------------------|--------------------------|
| GET    | `/api/appointments`       | List all appointments    |
| POST   | `/api/appointments`       | Create new appointment   |
| DELETE | `/api/appointments/:id`   | Delete an appointment    |

### POST body example
```json
{
  "name": "Jane Smith",
  "phone": "+19155550100",
  "appt_time": "2025-02-15T10:30"
}
```

---

## Simulation Mode
If Twilio is not configured, the server runs in **simulation mode**:
- Messages are logged to the server console
- The frontend shows a yellow banner + a message log panel
- All other functionality (database, dashboard, cron) works identically

---

## Deploying to Vercel / Railway
1. Push to GitHub
2. Connect repo to Railway (https://railway.app) for the backend
3. Set environment variables in Railway dashboard
4. Frontend can be deployed to Netlify (drag the `frontend/public` folder)

---

## Written Explanation (for submission)

**Tools used:** Node.js + Express for the API server, SQLite via `better-sqlite3` for zero-config persistent storage, Twilio for WhatsApp/SMS delivery, `node-cron` for the reminder scheduler, and plain HTML/CSS/JS for the frontend — no build step required.

**Data flow:** When a user submits the booking form, the browser POSTs to `/api/appointments`. The server validates the input, inserts a row into SQLite, immediately calls the Twilio API to send a WhatsApp/SMS confirmation, marks the record as confirmed, and returns the result. The dashboard calls `GET /api/appointments` on load and every 30 seconds, pulling live data from the database.

**Hardest part:** Handling the cron-based reminder without double-sending — solved by adding a `reminded` boolean column in SQLite that gets set to `1` after the first reminder fires, ensuring each customer gets exactly one reminder regardless of how many cron ticks pass.

**Simulation mode:** When Twilio credentials are absent, the send function logs the full message to console and the UI shows it inline — the integration point is clearly marked in `server.js` with comments so a real key can be dropped in with zero other changes.

**Time taken:** ~3 hours (design, coding, testing, documentation).
