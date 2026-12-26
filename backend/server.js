
const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const fs = require("fs");
const path = require("path");
const cors = require("cors");
require("dotenv").config();

const { BuildFree } = require("buildfree");

const {
  CMSX_API_KEY,
  JWT_SECRET,
  OWNER_EMAIL,
  OWNER_PASSWORD,
  FRONTEND_URL,
} = process.env;

const PORT = process.env.PORT || 5000;

// Validate required environment variables
const requiredVariables = {
  CMSX_API_KEY,
  JWT_SECRET,
  OWNER_EMAIL,
  OWNER_PASSWORD,
  FRONTEND_URL,
};

for (const [key, value] of Object.entries(requiredVariables)) {
  if (!value) {
    throw new Error(`Missing required environment variable: ${key}`);
  }
}

const app = express();

// Trusted frontend domains
const allowedOrigins = FRONTEND_URL.split(",")
  .map((url) => url.trim().replace(/\/$/, ""))
  .filter(Boolean);

// Security headers
app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  next();
});

// CORS
app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin.replace(/\/$/, ""))) {
        return callback(null, true);
      }

      return callback(new Error("Origin not allowed by CORS"));
    },
    methods: ["GET", "POST", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);

app.use(express.json({ limit: "20kb" }));

// CMSX connection
const buildfree = new BuildFree({
  apiKey: CMSX_API_KEY,
});

// Local JSON storage
// Note: Render's normal filesystem is not persistent across deployments.
const usersFile = path.join(__dirname, "users.json");
const complaintsFile = path.join(__dirname, "complaints.json");

function readJsonFile(file, fallback = []) {
  try {
    if (!fs.existsSync(file)) return fallback;

    const content = fs.readFileSync(file, "utf8");
    return JSON.parse(content);
  } catch (error) {
    console.error(`Could not read ${path.basename(file)}:`, error.message);
    throw new Error("Unable to read application data.");
  }
}

function writeJsonFile(file, data) {
  try {
    const temporaryFile = `${file}.tmp`;

    fs.writeFileSync(
      temporaryFile,
      JSON.stringify(data, null, 2),
      "utf8"
    );

    fs.renameSync(temporaryFile, file);
  } catch (error) {
    console.error(`Could not write ${path.basename(file)}:`, error.message);
    throw new Error("Unable to save application data.");
  }
}

const readUsers = () => readJsonFile(usersFile);
const writeUsers = (users) => writeJsonFile(usersFile, users);

const readComplaints = () => readJsonFile(complaintsFile);
const writeComplaints = (complaints) =>
  writeJsonFile(complaintsFile, complaints);

const clean = (value) =>
  String(value || "").trim().toLowerCase();

// CMSX collection records
async function records(collectionSlug) {
  const result = await buildfree.getRecords({
    projectSlug: "pgconnect",
    collectionSlug,
  });

  if (!result || !Array.isArray(result.data)) {
    throw new Error(`Invalid response from CMSX collection: ${collectionSlug}`);
  }

  return result.data;
}

// Find tenant by email
async function findTenant(email) {
  const tenants = await records("tenants");

  return tenants.find(
    (tenant) => clean(tenant.data?.email) === clean(email)
  );
}

// Create login response
function createLogin(email, role, name) {
  const token = jwt.sign(
    { email, role },
    JWT_SECRET,
    { expiresIn: "8h" }
  );

  return {
    role,
    name: name || null,
    token,
  };
}

// Health check
app.get("/health", (req, res) => {
  res.json({
    status: "ok",
    service: "PGConnect API",
  });
});

// Register tenant
app.post("/api/register", async (req, res) => {
  const email = clean(req.body.email);
  const password = String(req.body.password || "");

  if (!email || !email.includes("@")) {
    return res.status(400).json({
      error: "Please enter a valid email address.",
    });
  }

  if (password.length < 8) {
    return res.status(400).json({
      error: "Password must contain at least 8 characters.",
    });
  }

  if (email === clean(OWNER_EMAIL)) {
    return res.status(403).json({
      error: "Owner accounts cannot register as tenants.",
    });
  }

  const tenant = await findTenant(email);

  if (!tenant) {
    return res.status(403).json({
      error: "Ask the owner to add your email as a tenant first.",
    });
  }

  const users = readUsers();

  if (users.some((user) => clean(user.email) === email)) {
    return res.status(409).json({
      error: "Already registered. Please log in.",
    });
  }

  const hash = await bcrypt.hash(password, 12);

  users.push({ email, hash });
  writeUsers(users);

  return res.json(
    createLogin(email, "tenant", tenant.data.name)
  );
});

// Login
app.post("/api/login", async (req, res) => {
  const email = clean(req.body.email);
  const password = String(req.body.password || "");

  if (!email || !password) {
    return res.status(400).json({
      error: "Email and password are required.",
    });
  }

  // Owner login
  if (
    email === clean(OWNER_EMAIL) &&
    password === OWNER_PASSWORD
  ) {
    return res.json(createLogin(email, "owner", "Owner"));
  }

  // Tenant login
  const users = readUsers();

  const user = users.find(
    (item) => clean(item.email) === email
  );

  if (!user || !(await bcrypt.compare(password, user.hash))) {
    return res.status(401).json({
      error: "Wrong email or password.",
    });
  }

  const tenant = await findTenant(email);

  if (!tenant) {
    return res.status(403).json({
      error: "Tenant record not found. Contact the owner.",
    });
  }

  return res.json(
    createLogin(email, "tenant", tenant.data.name)
  );
});

// Authentication middleware for protected API routes
app.use("/api", (req, res, next) => {
  const authorization = req.headers.authorization || "";

  if (!authorization.startsWith("Bearer ")) {
    return res.status(401).json({
      error: "Please log in.",
    });
  }

  const token = authorization.slice(7);

  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch {
    return res.status(401).json({
      error: "Your session has expired. Please log in again.",
    });
  }
});

// Owner-only middleware
function ownerOnly(req, res, next) {
  if (req.user.role !== "owner") {
    return res.status(403).json({
      error: "Only the owner can perform this action.",
    });
  }

  next();
}

// Get all complaints - owner only
app.get("/api/complaints", ownerOnly, (req, res) => {
  return res.json(readComplaints());
});

// Resolve complaint - owner only
app.post("/api/complaints/:id/resolve", ownerOnly, (req, res) => {
  const complaints = readComplaints();

  const index = complaints.findIndex(
    (complaint) => complaint.id === req.params.id
  );

  if (index === -1) {
    return res.status(404).json({
      error: "Complaint not found.",
    });
  }

  complaints[index] = {
    ...complaints[index],
    status: "Resolved",
    resolvedAt: new Date().toISOString(),
  };

  writeComplaints(complaints);

  return res.json(complaints);
});

// Get CMSX collections
app.get("/api/:collection", async (req, res) => {
  const { collection } = req.params;

  const allowedCollections = [
    "tenants",
    "rooms",
    "announcements",
    "rent",
  ];

  if (!allowedCollections.includes(collection)) {
    return res.status(404).json({
      error: "Collection not found.",
    });
  }

  // Owner can access all supported collections
  if (req.user.role === "owner") {
    return res.json(await records(collection));
  }

  // Tenants can view announcements
  if (collection === "announcements") {
    return res.json(await records("announcements"));
  }

  // Tenants cannot view other tenants or all room records
  if (collection !== "rent") {
    return res.status(403).json({
      error: "You do not have permission to view this information.",
    });
  }

  // Return only this tenant's rent records
  const tenant = await findTenant(req.user.email);

  if (!tenant) {
    return res.json([]);
  }

  const rentRecords = await records("rent");

  const ownRentRecords = rentRecords.filter(
    (record) =>
      clean(record.data?.tenant) === clean(tenant.data.name)
  );

  return res.json(ownRentRecords);
});

// Submit complaint - tenant only
app.post("/api/complaints", async (req, res) => {
  if (req.user.role !== "tenant") {
    return res.status(403).json({
      error: "Only tenants can submit complaints.",
    });
  }

  const description = String(req.body.description || "").trim();

  if (!description || description.length > 1000) {
    return res.status(400).json({
      error: "Complaint must contain between 1 and 1000 characters.",
    });
  }

  const tenant = await findTenant(req.user.email);

  if (!tenant) {
    return res.status(403).json({
      error: "Tenant record not found.",
    });
  }

  // Submit to CMSX
  const result = await buildfree.submitForm({
    projectSlug: "pgconnect",
    formSlug: "complaint-form",
    data: {
      name: tenant.data.name,
      roomnumber: tenant.data.roomnumber,
      description,
    },
  });

  // Store a local copy for the owner dashboard
  const complaints = readComplaints();

  const newComplaint = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    name: tenant.data.name,
    roomnumber: tenant.data.roomnumber,
    description,
    date: new Date().toISOString(),
    status: "Open",
  };

  writeComplaints([newComplaint, ...complaints]);

  return res.status(201).json({
    message: "Complaint submitted successfully.",
    complaint: newComplaint,
    cmsx: result,
  });
});

// API 404 handler
app.use("/api", (req, res) => {
  res.status(404).json({
    error: "API endpoint not found.",
  });
});

// Central error handler
app.use((error, req, res, next) => {
  console.error("Server error:", error.message);

  if (error.message === "Origin not allowed by CORS") {
    return res.status(403).json({
      error: "This website is not allowed to access the API.",
    });
  }

  return res.status(500).json({
    error: "Something went wrong on the server.",
  });
});

// Start server
app.listen(PORT, "0.0.0.0", () => {
  console.log(`PGConnect API running on port ${PORT}`);
});
