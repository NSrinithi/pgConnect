const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const fs = require("fs");
const path = require("path");
require("dotenv").config();
const { BuildFree } = require("buildfree");
const cors = require("cors");
const { CMSX_API_KEY, JWT_SECRET, OWNER_EMAIL, OWNER_PASSWORD } = process.env;
if (!JWT_SECRET || !OWNER_EMAIL || !OWNER_PASSWORD) {
  throw new Error("Set JWT_SECRET, OWNER_EMAIL and OWNER_PASSWORD in .env");
}

const app = express();
app.use(cors({
  origin: process.env.FRONTEND_URL,
  methods: ["GET", "POST"],
  allowedHeaders: ["Content-Type", "Authorization"]
}));
const PORT = process.env.PORT || 5000;
app.use(express.json());
const buildfree = new BuildFree({ apiKey: CMSX_API_KEY });

const file = path.join(__dirname, "users.json");
const readUsers = () => (fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : []);
const clean = (v) => String(v || "").trim().toLowerCase();

async function records(collectionSlug) {
  const result = await buildfree.getRecords({ projectSlug: "pgconnect", collectionSlug });
  return result.data;
}
const findTenant = async (email) =>
  (await records("tenants")).find((t) => clean(t.data.email) === email);

const login = (email, role, name) => ({ role, name, token: jwt.sign({ email, role }, JWT_SECRET, { expiresIn: "8h" }) });

app.post("/api/register", async (req, res) => {
  const email = clean(req.body.email);
  const password = String(req.body.password || "");
  if (password.length < 8) return res.status(400).json({ error: "Password needs at least 8 characters" });
  const tenant = await findTenant(email);
  if (email === clean(OWNER_EMAIL) || !tenant) {
    return res.status(403).json({ error: "Ask the owner to add your email as a tenant first" });
  }
  const hash = await bcrypt.hash(password, 10);
  const users = readUsers();
  if (users.some((u) => u.email === email)) return res.status(409).json({ error: "Already registered. Log in instead." });
  fs.writeFileSync(file, JSON.stringify([...users, { email, hash }], null, 2));
  res.json(login(email, "tenant", tenant.data.name));
});

app.post("/api/login", async (req, res) => {
  const email = clean(req.body.email);
  const password = String(req.body.password || "");
  if (email === clean(OWNER_EMAIL) && password === OWNER_PASSWORD) return res.json(login(email, "owner"));
  const user = readUsers().find((u) => u.email === email);
  if (!user || !(await bcrypt.compare(password, user.hash))) {
    return res.status(401).json({ error: "Wrong email or password" });
  }
  const tenant = await findTenant(email); 
  if (!tenant) {
    return res.status(403).json({
      error: "Tenant record not found. Contact the owner."
    });
  }
  console.log(tenant);
  res.json(login(email, "tenant", tenant.data.name));
});

// Every route below needs a login
app.use("/api", (req, res, next) => {
  try {
    req.user = jwt.verify((req.headers.authorization || "").replace("Bearer ", ""), JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ error: "Please log in" });
  }
});

const complaintsFile = path.join(__dirname, "complaints.json");
const readComplaints = () =>
  fs.existsSync(complaintsFile) ? JSON.parse(fs.readFileSync(complaintsFile, "utf8")) : [];
const writeComplaints = (list) => fs.writeFileSync(complaintsFile, JSON.stringify(list, null, 2));
const ownerOnly = (req, res, next) =>
  req.user.role === "owner" ? next() : res.status(403).json({ error: "Only the owner can see this" });

// These must stay above "/api/:collection"
app.get("/api/complaints", ownerOnly, (req, res) => res.json(readComplaints()));

app.post("/api/complaints/:id/resolve", ownerOnly, (req, res) => {
  const list = readComplaints().map((c) => (c.id === req.params.id ? { ...c, status: "Resolved" } : c));
  writeComplaints(list);
  res.json(list);
});

app.get("/api/:collection", async (req, res) => {
  const { collection } = req.params;
  if (!["tenants", "rooms", "announcements", "rent"].includes(collection)) {
    return res.status(404).json({ error: "Not found" });
  }
  if (req.user.role === "owner" || collection === "announcements") {
    return res.json(await records(collection));
  }
  if (collection !== "rent") return res.status(403).json({ error: "Only the owner can see this" });

  // A tenant gets only the rent rows that carry their own name
  const me = await findTenant(req.user.email);
  if (!me) return res.json([]);
  const rows = await records("rent");
  res.json(rows.filter((r) => clean(r.data.tenant) === clean(me.data.name)));
});

app.post("/api/complaints", async (req, res) => {
  const description = String(req.body.description || "").trim();
  const me = await findTenant(req.user.email);
  if (!me || !description) return res.status(400).json({ error: "Could not send complaint" });
  const result = await buildfree.submitForm({
    projectSlug: "pgconnect",
    formSlug: "complaint-form",
    data: { name: me.data.name, roomnumber: me.data.roomnumber, description },
  });
  // Keep a copy so the owner can see it in the app
  writeComplaints([
    {
      id: Date.now().toString(), name: me.data.name, roomnumber: me.data.roomnumber,
      description, date: new Date().toISOString(), status: "Open"
    },
    ...readComplaints(),
  ]);
  res.json(result);
});

app.use((error, req, res, next) => {
  console.error(error);
  res.status(500).json({ error: "Something went wrong on the server" });
});
app.get("/health", (req, res) => {
  res.json({
    status: "ok",
    service: "PGConnect API"
  });
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`Server is running on port ${PORT}`);
});
