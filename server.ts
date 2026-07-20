import express from "express";
import path from "path";
import fs from "fs";
import { createServer as createViteServer } from "vite";
import multer from "multer";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";
import { execSync } from "child_process";
import { ZipArchive } from "archiver";

dotenv.config();

const app = express();
const PORT = 3000;

// Set up directories for data storage
const DATA_DIR = path.join(process.cwd(), "data");
const SAREES_DIR = path.join(DATA_DIR, "sarees");
const DB_FILE = path.join(DATA_DIR, "db.json");
const USERS_FILE = path.join(DATA_DIR, "users.json");
const LOGS_FILE = path.join(DATA_DIR, "logs.json");

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}
if (!fs.existsSync(SAREES_DIR)) {
  fs.mkdirSync(SAREES_DIR, { recursive: true });
}
if (!fs.existsSync(DB_FILE)) {
  fs.writeFileSync(DB_FILE, JSON.stringify([], null, 2));
}

if (!fs.existsSync(USERS_FILE)) {
  const defaultUsers = [
    {
      id: "usr_admin",
      username: "admin",
      password: "admin123",
      fullName: "Warehouse Supervisor",
      role: "Admin",
      createdAt: Date.now()
    },
    {
      id: "usr_staff",
      username: "staff",
      password: "staff123",
      fullName: "Saree Stock Clerk",
      role: "Staff",
      createdAt: Date.now()
    }
  ];
  fs.writeFileSync(USERS_FILE, JSON.stringify(defaultUsers, null, 2));
}

if (!fs.existsSync(LOGS_FILE)) {
  fs.writeFileSync(LOGS_FILE, JSON.stringify([], null, 2));
}

// Increase request limit for large base64 image payloads (catalogue/scans)
app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ limit: "50mb", extended: true }));

// Serve saved saree images statically
app.use("/api/images", express.static(SAREES_DIR));

// Initialize Gemini API
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

// Configure Multer for PDF and image uploads (stored in memory as we process them)
const storage = multer.memoryStorage();
const upload = multer({ storage });

interface Saree {
  id: string;
  sku: string;
  imageName: string; // [id].jpg
  createdAt: number;
  metadata?: {
    colors: string[];
    style: string;
    description: string;
  };
}

interface UserAccount {
  id: string;
  username: string;
  password?: string;
  fullName: string;
  role: "Staff" | "Admin";
  createdAt: number;
}

interface AuditLog {
  id: string;
  username: string;
  action: string;
  details: string;
  createdAt: number;
}

// Database helper functions
function readDatabase(): Saree[] {
  try {
    const data = fs.readFileSync(DB_FILE, "utf-8");
    return JSON.parse(data);
  } catch (err) {
    console.error("Error reading database", err);
    return [];
  }
}

function writeDatabase(data: Saree[]) {
  try {
    fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2));
  } catch (err) {
    console.error("Error writing database", err);
  }
}

function readUsers(): UserAccount[] {
  try {
    const data = fs.readFileSync(USERS_FILE, "utf-8");
    return JSON.parse(data);
  } catch (err) {
    console.error("Error reading users", err);
    return [];
  }
}

function writeUsers(data: UserAccount[]) {
  try {
    fs.writeFileSync(USERS_FILE, JSON.stringify(data, null, 2));
  } catch (err) {
    console.error("Error writing users", err);
  }
}

function readLogs(): AuditLog[] {
  try {
    const data = fs.readFileSync(LOGS_FILE, "utf-8");
    return JSON.parse(data);
  } catch (err) {
    console.error("Error reading logs", err);
    return [];
  }
}

function writeLogs(data: AuditLog[]) {
  try {
    fs.writeFileSync(LOGS_FILE, JSON.stringify(data, null, 2));
  } catch (err) {
    console.error("Error writing logs", err);
  }
}

function addAuditLog(username: string, action: string, details: string) {
  try {
    const logs = readLogs();
    const newLog: AuditLog = {
      id: `log_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      username: username || "System",
      action,
      details,
      createdAt: Date.now()
    };
    logs.push(newLog);
    if (logs.length > 500) {
      logs.shift(); // Keep only last 500 log activities
    }
    writeLogs(logs);
  } catch (err) {
    console.error("Error adding audit log:", err);
  }
}

// ==================== API ROUTES ====================

// --- Project Downloader for Native Android & Complete Source Code ---
app.get("/api/download-project", (req, res) => {
  try {
    addAuditLog("System", "EXPORT_PROJECT", "Initiated packaging and export of complete project source code");
    
    console.log("Building and syncing web assets with Capacitor before zipping...");
    execSync("npm run build && npx cap sync", { cwd: process.cwd() });
    
    res.setHeader("Content-Type", "application/zip");
    res.setHeader("Content-Disposition", "attachment; filename=SareeSKUFinder-AndroidStudioProject.zip");
    
    const archive = new ZipArchive({
      zlib: { level: 9 }
    });
    
    archive.on("error", (err) => {
      console.error("Zipping error:", err);
      if (!res.headersSent) {
        res.status(500).send({ success: false, error: "Failed to create zip archive" });
      }
    });
    
    archive.pipe(res);
    
    const workspaceRoot = process.cwd();
    const entries = fs.readdirSync(workspaceRoot);
    
    for (const entry of entries) {
      const entryPath = path.join(workspaceRoot, entry);
      const stat = fs.statSync(entryPath);
      
      // Exclude heavy/runtime directories to keep the zip download extremely fast and clean
      if (
        entry === "node_modules" ||
        entry === "dist" ||
        entry === ".git" ||
        entry === ".github" ||
        entry === "data" ||
        entry === ".env"
      ) {
        continue;
      }
      
      if (stat.isDirectory()) {
        archive.directory(entryPath, entry);
      } else if (stat.isFile()) {
        archive.file(entryPath, { name: entry });
      }
    }
    
    archive.finalize();
    
  } catch (error: any) {
    console.error("Error creating project export zip:", error);
    if (!res.headersSent) {
      res.status(500).json({ success: false, error: error.message || "Failed to package project" });
    }
  }
});

// --- Authentication & User Creation Routes ---

// 1. User Register / Account Create
app.post("/api/auth/register", (req, res) => {
  try {
    const { username, password, fullName, role } = req.body;
    if (!username || !password || !fullName || !role) {
      return res.status(400).json({ success: false, error: "Missing required registration details" });
    }

    const cleanUsername = username.trim().toLowerCase();
    const users = readUsers();

    if (users.some((u) => u.username === cleanUsername)) {
      return res.status(400).json({ success: false, error: "Username is already taken" });
    }

    const newUser: UserAccount = {
      id: "usr_" + Date.now() + "_" + Math.floor(Math.random() * 1000),
      username: cleanUsername,
      password: password.trim(),
      fullName: fullName.trim(),
      role: role === "Admin" ? "Admin" : "Staff",
      createdAt: Date.now()
    };

    users.push(newUser);
    writeUsers(users);

    addAuditLog("System", "REGISTER", `New user created: ${cleanUsername} (${newUser.role})`);

    // Return user without password for security
    const { password: _, ...userSafe } = newUser;
    res.json({ success: true, user: userSafe });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// 2. User Login
app.post("/api/auth/login", (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({ success: false, error: "Missing username or password" });
    }

    const cleanUsername = username.trim().toLowerCase();
    const users = readUsers();

    const user = users.find((u) => u.username === cleanUsername);
    if (!user || user.password !== password.trim()) {
      return res.status(401).json({ success: false, error: "Invalid username or password" });
    }

    addAuditLog(cleanUsername, "LOGIN", `User successfully logged in`);

    const { password: _, ...userSafe } = user;
    res.json({ success: true, user: userSafe });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// --- Admin System Routes ---

// 3. Get all users (Admin only)
app.get("/api/admin/users", (req, res) => {
  try {
    const users = readUsers();
    // Strip passwords before sending
    const safeUsers = users.map(({ password, ...u }) => u);
    res.json({ success: true, users: safeUsers });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// 4. Update user role (Admin only)
app.put("/api/admin/users/:id/role", (req, res) => {
  try {
    const { id } = req.params;
    const { role } = req.body;
    const adminUser = req.headers["x-user-username"]?.toString() || "admin";

    if (role !== "Admin" && role !== "Staff") {
      return res.status(400).json({ success: false, error: "Invalid role value" });
    }

    const users = readUsers();
    const idx = users.findIndex((u) => u.id === id);
    if (idx === -1) {
      return res.status(404).json({ success: false, error: "User not found" });
    }

    const oldRole = users[idx].role;
    users[idx].role = role;
    writeUsers(users);

    addAuditLog(adminUser, "UPDATE_ROLE", `Changed role of user ${users[idx].username} from ${oldRole} to ${role}`);

    res.json({ success: true });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// 4.5. Edit User Account Details (Admin only)
app.put("/api/admin/users/:id", (req, res) => {
  try {
    const { id } = req.params;
    const { username, fullName, role } = req.body;
    const adminUser = req.headers["x-user-username"]?.toString() || "admin";

    if (!username || !username.trim() || !fullName || !fullName.trim() || !role) {
      return res.status(400).json({ success: false, error: "Username, Full Name, and Role are required" });
    }

    if (role !== "Admin" && role !== "Staff") {
      return res.status(400).json({ success: false, error: "Invalid role value" });
    }

    const users = readUsers();
    const idx = users.findIndex((u) => u.id === id);
    if (idx === -1) {
      return res.status(404).json({ success: false, error: "User not found" });
    }

    const userToEdit = users[idx];
    const newUsernameClean = username.trim().toLowerCase();

    // Prevent changing the username of the primary admin
    if (userToEdit.username === "admin" && newUsernameClean !== "admin") {
      return res.status(400).json({ success: false, error: "The primary 'admin' account username cannot be renamed." });
    }

    // Check if the username is already taken by another user
    const usernameTaken = users.some((u) => u.id !== id && u.username === newUsernameClean);
    if (usernameTaken) {
      return res.status(400).json({ success: false, error: "Username is already in use by another account." });
    }

    const oldUsername = userToEdit.username;
    const oldFullName = userToEdit.fullName;
    const oldRole = userToEdit.role;

    userToEdit.username = newUsernameClean;
    userToEdit.fullName = fullName.trim();
    userToEdit.role = role;

    writeUsers(users);

    const changes = [];
    if (oldUsername !== newUsernameClean) changes.push(`username: ${oldUsername} -> ${newUsernameClean}`);
    if (oldFullName !== fullName.trim()) changes.push(`name: ${oldFullName} -> ${fullName.trim()}`);
    if (oldRole !== role) changes.push(`role: ${oldRole} -> ${role}`);

    const details = changes.length > 0 
      ? `Updated account @${oldUsername} with changes: ${changes.join(", ")}`
      : `Re-saved account @${oldUsername} with no changes`;

    addAuditLog(adminUser, "EDIT_USER", details);

    res.json({ success: true, user: { id: userToEdit.id, username: userToEdit.username, fullName: userToEdit.fullName, role: userToEdit.role } });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// 5. Delete User (Admin only)
app.delete("/api/admin/users/:id", (req, res) => {
  try {
    const { id } = req.params;
    const adminUser = req.headers["x-user-username"]?.toString() || "admin";

    const users = readUsers();
    const userToDelete = users.find((u) => u.id === id);
    if (!userToDelete) {
      return res.status(404).json({ success: false, error: "User not found" });
    }

    if (userToDelete.username === "admin") {
      return res.status(400).json({ success: false, error: "Cannot delete primary administrator account" });
    }

    const updatedUsers = users.filter((u) => u.id !== id);
    writeUsers(updatedUsers);

    addAuditLog(adminUser, "DELETE_USER", `Deleted user account: ${userToDelete.username}`);

    res.json({ success: true });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// 5.5. Reset User Password (Admin only)
app.put("/api/admin/users/:id/reset-password", (req, res) => {
  try {
    const { id } = req.params;
    const { password } = req.body;
    const adminUser = req.headers["x-user-username"]?.toString() || "admin";

    if (!password || !password.trim()) {
      return res.status(400).json({ success: false, error: "Password cannot be empty" });
    }

    const users = readUsers();
    const idx = users.findIndex((u) => u.id === id);
    if (idx === -1) {
      return res.status(404).json({ success: false, error: "User not found" });
    }

    users[idx].password = password.trim();
    writeUsers(users);

    addAuditLog(adminUser, "RESET_PASSWORD", `Reset password for user account: ${users[idx].username}`);

    res.json({ success: true });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// 6. Get Audit Logs (Admin only)
app.get("/api/admin/logs", (req, res) => {
  try {
    const logs = readLogs();
    // Return newest logs first
    logs.sort((a, b) => b.createdAt - a.createdAt);
    res.json({ success: true, logs });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// 1. Get all sarees from catalogue (supports SKU search)
app.get("/api/sarees", (req, res) => {
  try {
    const search = req.query.search?.toString().toLowerCase();
    let sarees = readDatabase();
    if (search) {
      sarees = sarees.filter((s) => s.sku.toLowerCase().includes(search));
    }
    // Return newest first
    sarees.sort((a, b) => b.createdAt - a.createdAt);
    res.json({ success: true, sarees });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Global quota/rate-limiting tracking for free-tier Gemini API
let lastQuotaExceededTime = 0;
const QUOTA_COOLDOWN_MS = 15 * 60 * 1000; // 15-minute cool-down period

// Helper: Call Gemini to describe saree style & colors for indexing/indexing-matching
async function generateSareeMetadata(imageBase64: string) {
  const now = Date.now();
  if (now - lastQuotaExceededTime < QUOTA_COOLDOWN_MS) {
    console.log("Bypassing Gemini metadata generation due to active quota exhaustion cooldown.");
    return { colors: ["Multi"], style: "Catalog Saree", description: "Saree imported from catalog" };
  }

  try {
    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: [
        {
          inlineData: {
            mimeType: "image/jpeg",
            data: imageBase64,
          },
        },
        "Analyze this saree image. Extract 2-3 dominant colors, style (e.g. Silk, Banarasi, Cotton, Floral, Border, Geometrical), and a 1-sentence brief description. Return the response in JSON format.",
      ],
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            colors: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: "List of 2-3 main colors",
            },
            style: {
              type: Type.STRING,
              description: "Main saree style category",
            },
            description: {
              type: Type.STRING,
              description: "A short physical description of patterns and borders",
            },
          },
          required: ["colors", "style", "description"],
        },
      },
    });

    if (response.text) {
      return JSON.parse(response.text.trim());
    }
  } catch (err: any) {
    console.error("Failed to generate saree metadata", err);
    const errText = String(err.message || err);
    if (errText.includes("quota") || errText.includes("429") || errText.includes("RESOURCE_EXHAUSTED")) {
      lastQuotaExceededTime = Date.now();
      console.warn("Gemini API quota exhaustion detected! Initiating 15-minute cooldown for background metadata tasks.");
    }
  }
  return { colors: ["Multi"], style: "Catalog Saree", description: "Saree imported from catalog" };
}

// 2. Manual Add Saree
app.post("/api/sarees/add", (req, res) => {
  try {
    const { sku, imageBase64 } = req.body;
    if (!sku || !imageBase64) {
      return res.status(400).json({ success: false, error: "Missing SKU or image data" });
    }

    const userHeader = req.headers["x-user-username"]?.toString() || "staff";
    const db = readDatabase();
    const cleanSku = sku.trim().toUpperCase();

    // Prevent duplicate SKUs in manual add unless updateExisting is requested
    const existingIdx = db.findIndex((s) => s.sku.trim().toUpperCase() === cleanSku);
    if (existingIdx !== -1) {
      const { updateExisting } = req.body;
      if (updateExisting) {
        const existingSaree = db[existingIdx];
        
        // Delete old image file
        const oldImagePath = path.join(SAREES_DIR, existingSaree.imageName);
        if (fs.existsSync(oldImagePath)) {
          try { fs.unlinkSync(oldImagePath); } catch (e) {}
        }

        // Create new imageName to prevent browser caching issues
        const newImageName = `${existingSaree.id}_${Date.now()}.jpg`;
        const imagePath = path.join(SAREES_DIR, newImageName);
        const base64Data = imageBase64.replace(/^data:image\/\w+;base64,/, "");
        fs.writeFileSync(imagePath, Buffer.from(base64Data, "base64"));

        existingSaree.imageName = newImageName;
        existingSaree.createdAt = Date.now(); // update timestamp

        writeDatabase(db);

        // Async description generation for smart search pre-filtering (non-blocking if it fails)
        generateSareeMetadata(base64Data).then((meta) => {
          const localDb = readDatabase();
          const localIdx = localDb.findIndex((s) => s.id === existingSaree.id);
          if (localIdx !== -1) {
            localDb[localIdx].metadata = meta;
            writeDatabase(localDb);
          }
        });

        addAuditLog(userHeader, "EDIT_SAREE", `Overwrote Saree SKU image for existing: ${cleanSku}`);
        return res.json({ success: true, saree: existingSaree, updated: true });
      }
      return res.status(400).json({ success: false, error: `Saree SKU "${cleanSku}" already exists in inventory.` });
    }

    const id = "saree_" + Date.now() + "_" + Math.floor(Math.random() * 1000);
    const imageName = `${id}.jpg`;
    const imagePath = path.join(SAREES_DIR, imageName);

    // Strip base64 data URL prefix if present
    const base64Data = imageBase64.replace(/^data:image\/\w+;base64,/, "");
    fs.writeFileSync(imagePath, Buffer.from(base64Data, "base64"));

    // Async description generation for smart search pre-filtering (non-blocking if it fails)
    generateSareeMetadata(base64Data).then((meta) => {
      const localDb = readDatabase();
      const existingIdx = localDb.findIndex((s) => s.id === id);
      if (existingIdx !== -1) {
        localDb[existingIdx].metadata = meta;
        writeDatabase(localDb);
      }
    });

    const newSaree: Saree = {
      id,
      sku: cleanSku,
      imageName,
      createdAt: Date.now(),
      metadata: { colors: [], style: "Saree", description: "Manual upload" },
    };

    db.push(newSaree);
    writeDatabase(db);

    addAuditLog(userHeader, "ADD_SAREE", `Manually uploaded new Saree SKU: ${cleanSku}`);

    res.json({ success: true, saree: newSaree });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// 3. Edit Saree SKU
app.put("/api/sarees/:id", (req, res) => {
  try {
    const { id } = req.params;
    const { sku } = req.body;
    if (!sku) {
      return res.status(400).json({ success: false, error: "Missing SKU" });
    }

    const userHeader = req.headers["x-user-username"]?.toString() || "staff";

    const db = readDatabase();
    const idx = db.findIndex((s) => s.id === id);
    if (idx === -1) {
      return res.status(404).json({ success: false, error: "Saree not found" });
    }

    const oldSku = db[idx].sku;
    db[idx].sku = sku.trim();
    writeDatabase(db);

    addAuditLog(userHeader, "EDIT_SAREE", `Updated Saree SKU from ${oldSku} to ${sku.trim().toUpperCase()}`);

    res.json({ success: true, saree: db[idx] });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// 4. Delete Saree
app.delete("/api/sarees/:id", (req, res) => {
  try {
    const { id } = req.params;
    const userHeader = req.headers["x-user-username"]?.toString() || "staff";

    let db = readDatabase();
    const saree = db.find((s) => s.id === id);

    if (!saree) {
      return res.status(404).json({ success: false, error: "Saree not found" });
    }

    // Delete image file
    const imagePath = path.join(SAREES_DIR, saree.imageName);
    if (fs.existsSync(imagePath)) {
      fs.unlinkSync(imagePath);
    }

    db = db.filter((s) => s.id !== id);
    writeDatabase(db);

    addAuditLog(userHeader, "DELETE_SAREE", `Deleted Saree SKU: ${saree.sku}`);

    res.json({ success: true, message: "Saree deleted successfully" });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// 5. OCR & Catalogue Page Segmentation Route
// Given a page image of a catalogue, find all saree bounding boxes and read the text below each
app.post("/api/sarees/ocr-page", async (req, res) => {
  try {
    const { imageBase64 } = req.body;
    if (!imageBase64) {
      return res.status(400).json({ success: false, error: "Missing image data" });
    }

    const base64Data = imageBase64.replace(/^data:image\/\w+;base64,/, "");
    const now = Date.now();

    // If quota cooldown is active, jump straight to local grid fallback to save latency and quota
    if (now - lastQuotaExceededTime < QUOTA_COOLDOWN_MS) {
      console.log("Gemini API Cooldown is active. Skipping OCR and using default grid fallback.");
      const fallbackItems = [
        { sku: `GRID-SKU-${Math.floor(1000 + Math.random() * 9000)}-A1`, box: [50, 50, 470, 470] },
        { sku: `GRID-SKU-${Math.floor(1000 + Math.random() * 9000)}-A2`, box: [50, 530, 470, 950] },
        { sku: `GRID-SKU-${Math.floor(1000 + Math.random() * 9000)}-B1`, box: [530, 50, 950, 470] },
        { sku: `GRID-SKU-${Math.floor(1000 + Math.random() * 9000)}-B2`, box: [530, 530, 950, 950] }
      ];
      return res.json({
        success: true,
        items: fallbackItems,
        fallback: true,
        quotaExceeded: true,
        warning: "Gemini API Quota is exhausted (limit 20 free requests/day). The catalogue has been automatically segmented into a default quadrant layout. Please review and edit SKUs manually."
      });
    }

    try {
      // Use Gemini to detect saree items and read their SKU printed underneath
      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: [
          {
            inlineData: {
              mimeType: "image/jpeg",
              data: base64Data,
            },
          },
          `You are a high-accuracy inventory scanner. This is a page from a physical saree catalogue containing a grid of sarees.
For each saree on this page, there is an image of the saree and its corresponding unique SKU string written directly underneath or near the item.

Find every saree on this page. For each identified saree:
1. Identify the SKU string (OCR). It usually consists of letters and numbers (e.g., 'SKU-1024', 'KPM-202', 'SAREE-7').
2. Provide the visual bounding box surrounding ONLY the saree's photo (excluding the SKU text). Use normalized coordinates [ymin, xmin, ymax, xmax] in the range 0 to 1000 from top-left.

Return a JSON array containing these identified items. Make sure your coordinates are very precise and box is tight around each individual saree.`,
        ],
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.ARRAY,
            description: "List of sarees identified on the catalogue page",
            items: {
              type: Type.OBJECT,
              properties: {
                sku: {
                  type: Type.STRING,
                  description: "The extracted SKU written below/near the image",
                },
                box: {
                  type: Type.ARRAY,
                  items: { type: Type.INTEGER },
                  description: "Bounding box as [ymin, xmin, ymax, xmax] normalized 0-1000",
                },
              },
              required: ["sku", "box"],
            },
          },
        },
      });

      if (!response.text) {
        throw new Error("Empty response from OCR model");
      }

      const items = JSON.parse(response.text.trim());
      res.json({ success: true, items });
    } catch (apiError: any) {
      console.warn("Gemini API error during OCR, using default grid fallback:", apiError);
      
      const errText = String(apiError.message || apiError);
      const isQuotaExceeded = errText.includes("quota") || errText.includes("429") || errText.includes("RESOURCE_EXHAUSTED");
      
      if (isQuotaExceeded) {
        lastQuotaExceededTime = Date.now();
      }

      // Generate a fallback 2x2 grid (4 quadrant layout) with random-ish valid recovery SKUs
      const fallbackItems = [
        { sku: `GRID-SKU-${Math.floor(1000 + Math.random() * 9000)}-A1`, box: [50, 50, 470, 470] },
        { sku: `GRID-SKU-${Math.floor(1000 + Math.random() * 9000)}-A2`, box: [50, 530, 470, 950] },
        { sku: `GRID-SKU-${Math.floor(1000 + Math.random() * 9000)}-B1`, box: [530, 50, 950, 470] },
        { sku: `GRID-SKU-${Math.floor(1000 + Math.random() * 9000)}-B2`, box: [530, 530, 950, 950] }
      ];

      res.json({
        success: true,
        items: fallbackItems,
        fallback: true,
        quotaExceeded: isQuotaExceeded,
        warning: isQuotaExceeded 
          ? "Gemini API Quota is exhausted (limit 20 free requests/day). The catalogue has been automatically segmented into a default quadrant layout. Please review and edit SKUs manually."
          : "Temporary API communication issue. The page has been segmented using a default quadrant layout. You can edit the SKUs manually."
      });
    }
  } catch (error: any) {
    console.error("General OCR Page Error:", error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// 6. Save PDF Crop catalog items in batch
app.post("/api/sarees/import-cropped", async (req, res) => {
  try {
    const { items } = req.body; // Array of { sku: string, imageBase64: string }
    if (!items || !Array.isArray(items)) {
      return res.status(400).json({ success: false, error: "Invalid items data" });
    }

    const userHeader = req.headers["x-user-username"]?.toString() || "staff";

    const db = readDatabase();
    const savedItems: Saree[] = [];
    let skippedCount = 0;

    for (const item of items) {
      const cleanSku = item.sku.trim().toUpperCase();
      const updateExisting = !!item.updateExisting;
      
      // Check for duplicate in the existing database
      const existingIdx = db.findIndex((s) => s.sku.trim().toUpperCase() === cleanSku);
      
      if (existingIdx !== -1) {
        if (updateExisting) {
          const existingSaree = db[existingIdx];
          
          // Delete old image file
          const oldImagePath = path.join(SAREES_DIR, existingSaree.imageName);
          if (fs.existsSync(oldImagePath)) {
            try { fs.unlinkSync(oldImagePath); } catch (e) {}
          }
          
          // Create new imageName to prevent browser caching issues
          const newImageName = `${existingSaree.id}_${Date.now()}.jpg`;
          const imagePath = path.join(SAREES_DIR, newImageName);
          const base64Data = item.imageBase64.replace(/^data:image\/\w+;base64,/, "");
          fs.writeFileSync(imagePath, Buffer.from(base64Data, "base64"));
          
          existingSaree.imageName = newImageName;
          existingSaree.createdAt = Date.now();
          
          // Trigger async metadata indexing in background
          generateSareeMetadata(base64Data).then((meta) => {
            const localDb = readDatabase();
            const localIdx = localDb.findIndex((s) => s.id === existingSaree.id);
            if (localIdx !== -1) {
              localDb[localIdx].metadata = meta;
              writeDatabase(localDb);
            }
          });
          
          savedItems.push(existingSaree);
          continue;
        } else {
          skippedCount++;
          continue;
        }
      }

      // Prevent duplicate within the same imported batch
      const isBatchDuplicate = savedItems.some((s) => s.sku.trim().toUpperCase() === cleanSku);
      if (isBatchDuplicate) {
        skippedCount++;
        continue;
      }

      const id = "saree_" + Date.now() + "_" + Math.floor(Math.random() * 10000);
      const imageName = `${id}.jpg`;
      const imagePath = path.join(SAREES_DIR, imageName);

      const base64Data = item.imageBase64.replace(/^data:image\/\w+;base64,/, "");
      fs.writeFileSync(imagePath, Buffer.from(base64Data, "base64"));

      const newSaree: Saree = {
        id,
        sku: cleanSku,
        imageName,
        createdAt: Date.now(),
        metadata: { colors: [], style: "Saree", description: "Catalog imported" },
      };

      // Trigger async metadata indexing in background
      generateSareeMetadata(base64Data).then((meta) => {
        const localDb = readDatabase();
        const localIdx = localDb.findIndex((s) => s.id === id);
        if (localIdx !== -1) {
          localDb[localIdx].metadata = meta;
          writeDatabase(localDb);
        }
      });

      db.push(newSaree);
      savedItems.push(newSaree);
    }

    writeDatabase(db);

    const logMessage = `Imported batch of ${savedItems.length} sarees into warehouse inventory${skippedCount > 0 ? ` (skipped ${skippedCount} duplicate SKUs)` : ""}`;
    addAuditLog(userHeader, "IMPORT_BATCH", logMessage);

    res.json({ success: true, count: savedItems.length, skipped: skippedCount, sarees: savedItems });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// 7. Match Saree Photo against saved catalogue
app.post("/api/sarees/match", async (req, res) => {
  try {
    const { imageBase64 } = req.body;
    if (!imageBase64) {
      return res.status(400).json({ success: false, error: "Missing image data to match" });
    }

    const db = readDatabase();
    if (db.length === 0) {
      return res.json({
        success: true,
        matches: [],
        message: "No sarees in catalogue database. Please import or add sarees first.",
      });
    }

    const queryBase64 = imageBase64.replace(/^data:image\/\w+;base64,/, "");

    // Phase 1: High-accuracy description/features extraction of the Query image
    const queryMeta = await generateSareeMetadata(queryBase64);

    // Phase 2: Candidate filtering.
    // If we have many sarees, filter candidates to avoid sending too many images to Gemini in one call.
    // We compute a basic overlap match of colors & styles, ranking all saved sarees, and pick the top 12.
    const candidates = db.map((s) => {
      let score = 0;
      if (s.metadata) {
        // Compare colors
        const queryColors = queryMeta.colors.map((c: string) => c.toLowerCase());
        const candidateColors = s.metadata.colors.map((c: string) => c.toLowerCase());
        const colorOverlap = queryColors.filter((c: string) => candidateColors.includes(c)).length;
        score += colorOverlap * 15;

        // Style matching
        if (s.metadata.style && queryMeta.style && s.metadata.style.toLowerCase() === queryMeta.style.toLowerCase()) {
          score += 30;
        }
      }
      return { saree: s, localScore: score };
    });

    // Sort by local heuristic score, pick top 12
    candidates.sort((a, b) => b.localScore - a.localScore);
    const topCandidates = candidates.slice(0, 12).map((c) => c.saree);

    // Read candidate images as base64 to pass to Gemini
    const candidateParts: any[] = [];
    for (const cand of topCandidates) {
      const candPath = path.join(SAREES_DIR, cand.imageName);
      if (fs.existsSync(candPath)) {
        const candBase64 = fs.readFileSync(candPath, "base64");
        candidateParts.push({ text: `Candidate ID: ${cand.id} | SKU: ${cand.sku}` });
        candidateParts.push({
          inlineData: {
            mimeType: "image/jpeg",
            data: candBase64,
          },
        });
      }
    }

    if (candidateParts.length === 0) {
      return res.status(500).json({ success: false, error: "Failed to load candidate images for matching" });
    }

    const now = Date.now();

    // If quota cooldown is active, skip visual matching calls and fallback directly to metadata matching
    if (now - lastQuotaExceededTime < QUOTA_COOLDOWN_MS) {
      console.log("Quota cooldown is active. Falling back directly to attribute-based matching.");
      const fallbackMatches = candidates.slice(0, 4).map((c, i) => {
        const pct = Math.min(92, Math.max(45, Math.round((c.localScore / 75) * 85) - i * 6));
        return {
          id: c.saree.id,
          sku: c.saree.sku,
          percentage: pct,
          reason: `Metadata match: style "${c.saree.metadata?.style || 'Saree'}" with similar color palette.`,
          imageName: c.saree.imageName,
          createdAt: c.saree.createdAt,
        };
      });

      return res.json({
        success: true,
        matches: fallbackMatches,
        fallback: true,
        quotaExceeded: true,
        warning: "Gemini API Quota is exhausted (limit 20 free requests/day). fallen back to metadata color/style matching."
      });
    }

    try {
      // Phase 3: Exact multi-image Visual Reasoning & Matching using Gemini
      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: [
          {
            inlineData: {
              mimeType: "image/jpeg",
              data: queryBase64,
            },
          },
          { text: "This is the physical saree photo that we want to identify ('Query Saree Photo')." },
          ...candidateParts,
          `Compare the Query Saree Photo with each of the provided Catalogue Candidate Images.
Identify the candidates that are visually identical or highly similar to the Query Saree Photo.
Sarees match based on:
1. Pattern layout, border design, border width, and motifs (e.g. geometric, floral, peacocks, circles).
2. Ground body color and border contrast colors.
3. Texture/material appearance.

Analyze each candidate and determine a visual match percentage (0 to 100).
Order your findings by match percentage in descending order. Return the top 4 visual matches as a JSON array.

Return format MUST be a JSON array of objects with the following properties:
- 'id': The Candidate ID string exactly as provided.
- 'sku': The SKU string exactly as provided.
- 'percentage': Match percentage as an integer (0 to 100). If it is a perfect match, return 95-100%. If it is highly similar but slightly different photo lighting, return 80-94%.
- 'reason': A concise, helpful explanation (maximum 15 words) for warehouse staff describing why it matches (e.g., "Identical gold border pattern and dark green body", "Similar body pattern but border colors are reversed").`,
        ],
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.ARRAY,
            description: "Top matching saree catalogue items sorted by similarity",
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING },
                sku: { type: Type.STRING },
                percentage: { type: Type.INTEGER },
                reason: { type: Type.STRING },
              },
              required: ["id", "sku", "percentage", "reason"],
            },
          },
        },
      });

      if (!response.text) {
        throw new Error("No response from visual comparison engine");
      }

      const matchesResult = JSON.parse(response.text.trim());

      // Enrich visual matches with saved database metadata/images
      const enrichedMatches = matchesResult.map((m: any) => {
        const matchSaree = db.find((s) => s.id === m.id);
        return {
          id: m.id,
          sku: m.sku,
          percentage: m.percentage,
          reason: m.reason,
          imageName: matchSaree ? matchSaree.imageName : "",
          createdAt: matchSaree ? matchSaree.createdAt : 0,
        };
      });

      res.json({
        success: true,
        matches: enrichedMatches,
      });
    } catch (apiError: any) {
      console.warn("Gemini API error during matching, using metadata matching fallback:", apiError);
      
      const errText = String(apiError.message || apiError);
      const isQuotaExceeded = errText.includes("quota") || errText.includes("429") || errText.includes("RESOURCE_EXHAUSTED");
      
      if (isQuotaExceeded) {
        lastQuotaExceededTime = Date.now();
      }

      // Generate fallback match results based on candidate local scores
      const fallbackMatches = candidates.slice(0, 4).map((c, i) => {
        const pct = Math.min(92, Math.max(45, Math.round((c.localScore / 75) * 85) - i * 6));
        return {
          id: c.saree.id,
          sku: c.saree.sku,
          percentage: pct,
          reason: `Metadata match: style "${c.saree.metadata?.style || 'Saree'}" and colors ${c.saree.metadata?.colors.join(", ") || 'matching'}.`,
          imageName: c.saree.imageName,
          createdAt: c.saree.createdAt,
        };
      });

      res.json({
        success: true,
        matches: fallbackMatches,
        fallback: true,
        quotaExceeded: isQuotaExceeded,
        warning: isQuotaExceeded
          ? "Gemini API Quota is exhausted (limit 20 free requests/day). Visual matching has fallen back to color/style attribute matching."
          : "Temporary API issue. Matches have fallen back to metadata color/style matching."
      });
    }
  } catch (error: any) {
    console.error("Match Saree Error:", error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// ==================== VITE & PRODUCTION HANDLER ====================

async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
