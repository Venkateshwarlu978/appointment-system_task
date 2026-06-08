require("dotenv").config();
const express = require("express");
const cors = require("cors");
const path = require("path");
const fs = require("fs");

const DB_PATH = path.join(__dirname, "appointments.db.json");

// ─── Twilio Setup ─────────────────────────────────────────────────────────────
let twilioClient = null;
if (
  process.env.TWILIO_ACCOUNT_SID &&
  process.env.TWILIO_AUTH_TOKEN &&
  process.env.TWILIO_ACCOUNT_SID !== "your_account_sid"
) {
  const twilio = require("twilio");
  twilioClient = twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);
  console.log("✅ Twilio connected — real messages will be sent.");
} else {
  console.log("⚠️  Twilio not configured — SIMULATION mode active (messages logged to console).");
}

// ─── Simple JSON-based persistence (pure JS, no native addons) ───────────────
let appointments = [];
let nextId = 1;

function loadDB() {
  if (fs.existsSync(DB_PATH)) {
    const raw = JSON.parse(fs.readFileSync(DB_PATH, "utf8"));
    appointments = raw.appointments || [];
    nextId = raw.nextId || 1;
  }
}
function saveDB() {
  fs.writeFileSync(DB_PATH, JSON.stringify({ appointments, nextId }, null, 2));
}
loadDB();
console.log(`✅ Database ready — ${appointments.length} appointment(s) loaded.`);

// ─── Messaging Helper ─────────────────────────────────────────────────────────
async function sendMessage(to, body) {
  const from = process.env.TWILIO_FROM || "whatsapp:+14155238886";
  const isWhatsApp = from.startsWith("whatsapp:");
  const toFormatted = isWhatsApp ? `whatsapp:${to}` : to;

  if (twilioClient) {
    const message = await twilioClient.messages.create({ from, to: toFormatted, body });
    console.log(`📨 ${isWhatsApp ? "WhatsApp" : "SMS"} sent → ${to} | SID: ${message.sid}`);
    return { success: true, sid: message.sid, simulated: false };
  } else {
    console.log("─".repeat(60));
    console.log(`📱 [SIMULATED ${isWhatsApp ? "WhatsApp" : "SMS"}]`);
    console.log(`   To:   ${to}`);
    console.log(`   Body: ${body}`);
    console.log("─".repeat(60));
    return { success: true, simulated: true };
  }
}

// ─── Express App ──────────────────────────────────────────────────────────────
const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, "..", "frontend", "public")));

// POST /api/appointments
app.post("/api/appointments", async (req, res) => {
  const { name, phone, appt_time } = req.body;
  if (!name || !phone || !appt_time) {
    return res.status(400).json({ error: "name, phone, and appt_time are required." });
  }

  const normalizedPhone = phone.startsWith("+") ? phone : `+${phone}`;
  const id = nextId++;
  const apptDate = new Date(appt_time);
  const friendly = apptDate.toLocaleString("en-US", {
    weekday: "long", year: "numeric", month: "long",
    day: "numeric", hour: "2-digit", minute: "2-digit",
  });

  const confirmBody =
    `Hi ${name}! ✅ Your appointment has been confirmed for ${friendly}. ` +
    `If you need to reschedule, please call us. — Better Call Centers / El Paso Water Quality`;

  const msgResult = await sendMessage(normalizedPhone, confirmBody);

  const appt = {
    id,
    name,
    phone: normalizedPhone,
    appt_time,
    confirmed: 1,
    reminded: 0,
    created_at: new Date().toISOString(),
  };
  appointments.push(appt);
  saveDB();

  res.status(201).json({ appointment: appt, message_sent: msgResult });
});

// GET /api/appointments
app.get("/api/appointments", (req, res) => {
  const sorted = [...appointments].sort(
    (a, b) => new Date(a.appt_time) - new Date(b.appt_time)
  );
  res.json(sorted);
});

// DELETE /api/appointments/:id
app.delete("/api/appointments/:id", (req, res) => {
  const id = parseInt(req.params.id);
  appointments = appointments.filter((a) => a.id !== id);
  saveDB();
  res.json({ success: true });
});

// ─── Native Interval (Replaces node-cron entirely) ──────────────────────────
setInterval(async () => {
  const now = new Date();
  const oneHourLater = new Date(now.getTime() + 60 * 60 * 1000);

  const upcoming = appointments.filter(
    (a) => !a.reminded && new Date(a.appt_time) > now && new Date(a.appt_time) <= oneHourLater
  );

  for (const appt of upcoming) {
    const minutesAway = Math.round((new Date(appt.appt_time) - now) / 60000);
    const reminderBody =
      `⏰ Reminder, ${appt.name}! Your appointment is in ~${minutesAway} minutes. ` +
      `Please be ready. — Better Call Centers / El Paso Water Quality`;

    await sendMessage(appt.phone, reminderBody);
    appt.reminded = 1;
    saveDB();
    console.log(`🔔 Reminder sent to ${appt.name} (${appt.phone})`);
  }
}, 60000);
console.log("⏰ Native scheduler active — checks for 1-hour reminders every minute.");

// ─── Start ────────────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`\n🚀 Server running → http://localhost:${PORT}`);
  console.log(`   Frontend:  http://localhost:${PORT}`);
  console.log(`   API:       http://localhost:${PORT}/api/appointments\n`);
});

