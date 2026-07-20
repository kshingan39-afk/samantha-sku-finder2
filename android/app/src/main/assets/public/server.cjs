var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// server.ts
var import_express = __toESM(require("express"), 1);
var import_path = __toESM(require("path"), 1);
var import_fs = __toESM(require("fs"), 1);
var import_vite = require("vite");
var import_multer = __toESM(require("multer"), 1);
var import_genai = require("@google/genai");
var import_dotenv = __toESM(require("dotenv"), 1);
import_dotenv.default.config();
var app = (0, import_express.default)();
var PORT = 3e3;
var DATA_DIR = import_path.default.join(process.cwd(), "data");
var SAREES_DIR = import_path.default.join(DATA_DIR, "sarees");
var DB_FILE = import_path.default.join(DATA_DIR, "db.json");
var USERS_FILE = import_path.default.join(DATA_DIR, "users.json");
var LOGS_FILE = import_path.default.join(DATA_DIR, "logs.json");
if (!import_fs.default.existsSync(DATA_DIR)) {
  import_fs.default.mkdirSync(DATA_DIR, { recursive: true });
}
if (!import_fs.default.existsSync(SAREES_DIR)) {
  import_fs.default.mkdirSync(SAREES_DIR, { recursive: true });
}
if (!import_fs.default.existsSync(DB_FILE)) {
  import_fs.default.writeFileSync(DB_FILE, JSON.stringify([], null, 2));
}
if (!import_fs.default.existsSync(USERS_FILE)) {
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
  import_fs.default.writeFileSync(USERS_FILE, JSON.stringify(defaultUsers, null, 2));
}
if (!import_fs.default.existsSync(LOGS_FILE)) {
  import_fs.default.writeFileSync(LOGS_FILE, JSON.stringify([], null, 2));
}
app.use(import_express.default.json({ limit: "50mb" }));
app.use(import_express.default.urlencoded({ limit: "50mb", extended: true }));
app.use("/api/images", import_express.default.static(SAREES_DIR));
var ai = new import_genai.GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build"
    }
  }
});
var storage = import_multer.default.memoryStorage();
var upload = (0, import_multer.default)({ storage });
function readDatabase() {
  try {
    const data = import_fs.default.readFileSync(DB_FILE, "utf-8");
    return JSON.parse(data);
  } catch (err) {
    console.error("Error reading database", err);
    return [];
  }
}
function writeDatabase(data) {
  try {
    import_fs.default.writeFileSync(DB_FILE, JSON.stringify(data, null, 2));
  } catch (err) {
    console.error("Error writing database", err);
  }
}
function readUsers() {
  try {
    const data = import_fs.default.readFileSync(USERS_FILE, "utf-8");
    return JSON.parse(data);
  } catch (err) {
    console.error("Error reading users", err);
    return [];
  }
}
function writeUsers(data) {
  try {
    import_fs.default.writeFileSync(USERS_FILE, JSON.stringify(data, null, 2));
  } catch (err) {
    console.error("Error writing users", err);
  }
}
function readLogs() {
  try {
    const data = import_fs.default.readFileSync(LOGS_FILE, "utf-8");
    return JSON.parse(data);
  } catch (err) {
    console.error("Error reading logs", err);
    return [];
  }
}
function writeLogs(data) {
  try {
    import_fs.default.writeFileSync(LOGS_FILE, JSON.stringify(data, null, 2));
  } catch (err) {
    console.error("Error writing logs", err);
  }
}
function addAuditLog(username, action, details) {
  try {
    const logs = readLogs();
    const newLog = {
      id: `log_${Date.now()}_${Math.floor(Math.random() * 1e3)}`,
      username: username || "System",
      action,
      details,
      createdAt: Date.now()
    };
    logs.push(newLog);
    if (logs.length > 500) {
      logs.shift();
    }
    writeLogs(logs);
  } catch (err) {
    console.error("Error adding audit log:", err);
  }
}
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
    const newUser = {
      id: "usr_" + Date.now() + "_" + Math.floor(Math.random() * 1e3),
      username: cleanUsername,
      password: password.trim(),
      fullName: fullName.trim(),
      role: role === "Admin" ? "Admin" : "Staff",
      createdAt: Date.now()
    };
    users.push(newUser);
    writeUsers(users);
    addAuditLog("System", "REGISTER", `New user created: ${cleanUsername} (${newUser.role})`);
    const { password: _, ...userSafe } = newUser;
    res.json({ success: true, user: userSafe });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});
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
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});
app.get("/api/admin/users", (req, res) => {
  try {
    const users = readUsers();
    const safeUsers = users.map(({ password, ...u }) => u);
    res.json({ success: true, users: safeUsers });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});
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
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});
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
    if (userToEdit.username === "admin" && newUsernameClean !== "admin") {
      return res.status(400).json({ success: false, error: "The primary 'admin' account username cannot be renamed." });
    }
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
    const details = changes.length > 0 ? `Updated account @${oldUsername} with changes: ${changes.join(", ")}` : `Re-saved account @${oldUsername} with no changes`;
    addAuditLog(adminUser, "EDIT_USER", details);
    res.json({ success: true, user: { id: userToEdit.id, username: userToEdit.username, fullName: userToEdit.fullName, role: userToEdit.role } });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});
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
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});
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
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});
app.get("/api/admin/logs", (req, res) => {
  try {
    const logs = readLogs();
    logs.sort((a, b) => b.createdAt - a.createdAt);
    res.json({ success: true, logs });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});
app.get("/api/sarees", (req, res) => {
  try {
    const search = req.query.search?.toString().toLowerCase();
    let sarees = readDatabase();
    if (search) {
      sarees = sarees.filter((s) => s.sku.toLowerCase().includes(search));
    }
    sarees.sort((a, b) => b.createdAt - a.createdAt);
    res.json({ success: true, sarees });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});
var lastQuotaExceededTime = 0;
var QUOTA_COOLDOWN_MS = 15 * 60 * 1e3;
async function generateSareeMetadata(imageBase64) {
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
            data: imageBase64
          }
        },
        "Analyze this saree image. Extract 2-3 dominant colors, style (e.g. Silk, Banarasi, Cotton, Floral, Border, Geometrical), and a 1-sentence brief description. Return the response in JSON format."
      ],
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: import_genai.Type.OBJECT,
          properties: {
            colors: {
              type: import_genai.Type.ARRAY,
              items: { type: import_genai.Type.STRING },
              description: "List of 2-3 main colors"
            },
            style: {
              type: import_genai.Type.STRING,
              description: "Main saree style category"
            },
            description: {
              type: import_genai.Type.STRING,
              description: "A short physical description of patterns and borders"
            }
          },
          required: ["colors", "style", "description"]
        }
      }
    });
    if (response.text) {
      return JSON.parse(response.text.trim());
    }
  } catch (err) {
    console.error("Failed to generate saree metadata", err);
    const errText = String(err.message || err);
    if (errText.includes("quota") || errText.includes("429") || errText.includes("RESOURCE_EXHAUSTED")) {
      lastQuotaExceededTime = Date.now();
      console.warn("Gemini API quota exhaustion detected! Initiating 15-minute cooldown for background metadata tasks.");
    }
  }
  return { colors: ["Multi"], style: "Catalog Saree", description: "Saree imported from catalog" };
}
app.post("/api/sarees/add", (req, res) => {
  try {
    const { sku, imageBase64 } = req.body;
    if (!sku || !imageBase64) {
      return res.status(400).json({ success: false, error: "Missing SKU or image data" });
    }
    const userHeader = req.headers["x-user-username"]?.toString() || "staff";
    const db = readDatabase();
    const cleanSku = sku.trim().toUpperCase();
    const existingIdx = db.findIndex((s) => s.sku.trim().toUpperCase() === cleanSku);
    if (existingIdx !== -1) {
      const { updateExisting } = req.body;
      if (updateExisting) {
        const existingSaree = db[existingIdx];
        const oldImagePath = import_path.default.join(SAREES_DIR, existingSaree.imageName);
        if (import_fs.default.existsSync(oldImagePath)) {
          try {
            import_fs.default.unlinkSync(oldImagePath);
          } catch (e) {
          }
        }
        const newImageName = `${existingSaree.id}_${Date.now()}.jpg`;
        const imagePath2 = import_path.default.join(SAREES_DIR, newImageName);
        const base64Data2 = imageBase64.replace(/^data:image\/\w+;base64,/, "");
        import_fs.default.writeFileSync(imagePath2, Buffer.from(base64Data2, "base64"));
        existingSaree.imageName = newImageName;
        existingSaree.createdAt = Date.now();
        writeDatabase(db);
        generateSareeMetadata(base64Data2).then((meta) => {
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
    const id = "saree_" + Date.now() + "_" + Math.floor(Math.random() * 1e3);
    const imageName = `${id}.jpg`;
    const imagePath = import_path.default.join(SAREES_DIR, imageName);
    const base64Data = imageBase64.replace(/^data:image\/\w+;base64,/, "");
    import_fs.default.writeFileSync(imagePath, Buffer.from(base64Data, "base64"));
    generateSareeMetadata(base64Data).then((meta) => {
      const localDb = readDatabase();
      const existingIdx2 = localDb.findIndex((s) => s.id === id);
      if (existingIdx2 !== -1) {
        localDb[existingIdx2].metadata = meta;
        writeDatabase(localDb);
      }
    });
    const newSaree = {
      id,
      sku: cleanSku,
      imageName,
      createdAt: Date.now(),
      metadata: { colors: [], style: "Saree", description: "Manual upload" }
    };
    db.push(newSaree);
    writeDatabase(db);
    addAuditLog(userHeader, "ADD_SAREE", `Manually uploaded new Saree SKU: ${cleanSku}`);
    res.json({ success: true, saree: newSaree });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});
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
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});
app.delete("/api/sarees/:id", (req, res) => {
  try {
    const { id } = req.params;
    const userHeader = req.headers["x-user-username"]?.toString() || "staff";
    let db = readDatabase();
    const saree = db.find((s) => s.id === id);
    if (!saree) {
      return res.status(404).json({ success: false, error: "Saree not found" });
    }
    const imagePath = import_path.default.join(SAREES_DIR, saree.imageName);
    if (import_fs.default.existsSync(imagePath)) {
      import_fs.default.unlinkSync(imagePath);
    }
    db = db.filter((s) => s.id !== id);
    writeDatabase(db);
    addAuditLog(userHeader, "DELETE_SAREE", `Deleted Saree SKU: ${saree.sku}`);
    res.json({ success: true, message: "Saree deleted successfully" });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});
app.post("/api/sarees/ocr-page", async (req, res) => {
  try {
    const { imageBase64 } = req.body;
    if (!imageBase64) {
      return res.status(400).json({ success: false, error: "Missing image data" });
    }
    const base64Data = imageBase64.replace(/^data:image\/\w+;base64,/, "");
    const now = Date.now();
    if (now - lastQuotaExceededTime < QUOTA_COOLDOWN_MS) {
      console.log("Gemini API Cooldown is active. Skipping OCR and using default grid fallback.");
      const fallbackItems = [
        { sku: `GRID-SKU-${Math.floor(1e3 + Math.random() * 9e3)}-A1`, box: [50, 50, 470, 470] },
        { sku: `GRID-SKU-${Math.floor(1e3 + Math.random() * 9e3)}-A2`, box: [50, 530, 470, 950] },
        { sku: `GRID-SKU-${Math.floor(1e3 + Math.random() * 9e3)}-B1`, box: [530, 50, 950, 470] },
        { sku: `GRID-SKU-${Math.floor(1e3 + Math.random() * 9e3)}-B2`, box: [530, 530, 950, 950] }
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
      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: [
          {
            inlineData: {
              mimeType: "image/jpeg",
              data: base64Data
            }
          },
          `You are a high-accuracy inventory scanner. This is a page from a physical saree catalogue containing a grid of sarees.
For each saree on this page, there is an image of the saree and its corresponding unique SKU string written directly underneath or near the item.

Find every saree on this page. For each identified saree:
1. Identify the SKU string (OCR). It usually consists of letters and numbers (e.g., 'SKU-1024', 'KPM-202', 'SAREE-7').
2. Provide the visual bounding box surrounding ONLY the saree's photo (excluding the SKU text). Use normalized coordinates [ymin, xmin, ymax, xmax] in the range 0 to 1000 from top-left.

Return a JSON array containing these identified items. Make sure your coordinates are very precise and box is tight around each individual saree.`
        ],
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: import_genai.Type.ARRAY,
            description: "List of sarees identified on the catalogue page",
            items: {
              type: import_genai.Type.OBJECT,
              properties: {
                sku: {
                  type: import_genai.Type.STRING,
                  description: "The extracted SKU written below/near the image"
                },
                box: {
                  type: import_genai.Type.ARRAY,
                  items: { type: import_genai.Type.INTEGER },
                  description: "Bounding box as [ymin, xmin, ymax, xmax] normalized 0-1000"
                }
              },
              required: ["sku", "box"]
            }
          }
        }
      });
      if (!response.text) {
        throw new Error("Empty response from OCR model");
      }
      const items = JSON.parse(response.text.trim());
      res.json({ success: true, items });
    } catch (apiError) {
      console.warn("Gemini API error during OCR, using default grid fallback:", apiError);
      const errText = String(apiError.message || apiError);
      const isQuotaExceeded = errText.includes("quota") || errText.includes("429") || errText.includes("RESOURCE_EXHAUSTED");
      if (isQuotaExceeded) {
        lastQuotaExceededTime = Date.now();
      }
      const fallbackItems = [
        { sku: `GRID-SKU-${Math.floor(1e3 + Math.random() * 9e3)}-A1`, box: [50, 50, 470, 470] },
        { sku: `GRID-SKU-${Math.floor(1e3 + Math.random() * 9e3)}-A2`, box: [50, 530, 470, 950] },
        { sku: `GRID-SKU-${Math.floor(1e3 + Math.random() * 9e3)}-B1`, box: [530, 50, 950, 470] },
        { sku: `GRID-SKU-${Math.floor(1e3 + Math.random() * 9e3)}-B2`, box: [530, 530, 950, 950] }
      ];
      res.json({
        success: true,
        items: fallbackItems,
        fallback: true,
        quotaExceeded: isQuotaExceeded,
        warning: isQuotaExceeded ? "Gemini API Quota is exhausted (limit 20 free requests/day). The catalogue has been automatically segmented into a default quadrant layout. Please review and edit SKUs manually." : "Temporary API communication issue. The page has been segmented using a default quadrant layout. You can edit the SKUs manually."
      });
    }
  } catch (error) {
    console.error("General OCR Page Error:", error);
    res.status(500).json({ success: false, error: error.message });
  }
});
app.post("/api/sarees/import-cropped", async (req, res) => {
  try {
    const { items } = req.body;
    if (!items || !Array.isArray(items)) {
      return res.status(400).json({ success: false, error: "Invalid items data" });
    }
    const userHeader = req.headers["x-user-username"]?.toString() || "staff";
    const db = readDatabase();
    const savedItems = [];
    let skippedCount = 0;
    for (const item of items) {
      const cleanSku = item.sku.trim().toUpperCase();
      const updateExisting = !!item.updateExisting;
      const existingIdx = db.findIndex((s) => s.sku.trim().toUpperCase() === cleanSku);
      if (existingIdx !== -1) {
        if (updateExisting) {
          const existingSaree = db[existingIdx];
          const oldImagePath = import_path.default.join(SAREES_DIR, existingSaree.imageName);
          if (import_fs.default.existsSync(oldImagePath)) {
            try {
              import_fs.default.unlinkSync(oldImagePath);
            } catch (e) {
            }
          }
          const newImageName = `${existingSaree.id}_${Date.now()}.jpg`;
          const imagePath2 = import_path.default.join(SAREES_DIR, newImageName);
          const base64Data2 = item.imageBase64.replace(/^data:image\/\w+;base64,/, "");
          import_fs.default.writeFileSync(imagePath2, Buffer.from(base64Data2, "base64"));
          existingSaree.imageName = newImageName;
          existingSaree.createdAt = Date.now();
          generateSareeMetadata(base64Data2).then((meta) => {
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
      const isBatchDuplicate = savedItems.some((s) => s.sku.trim().toUpperCase() === cleanSku);
      if (isBatchDuplicate) {
        skippedCount++;
        continue;
      }
      const id = "saree_" + Date.now() + "_" + Math.floor(Math.random() * 1e4);
      const imageName = `${id}.jpg`;
      const imagePath = import_path.default.join(SAREES_DIR, imageName);
      const base64Data = item.imageBase64.replace(/^data:image\/\w+;base64,/, "");
      import_fs.default.writeFileSync(imagePath, Buffer.from(base64Data, "base64"));
      const newSaree = {
        id,
        sku: cleanSku,
        imageName,
        createdAt: Date.now(),
        metadata: { colors: [], style: "Saree", description: "Catalog imported" }
      };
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
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});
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
        message: "No sarees in catalogue database. Please import or add sarees first."
      });
    }
    const queryBase64 = imageBase64.replace(/^data:image\/\w+;base64,/, "");
    const queryMeta = await generateSareeMetadata(queryBase64);
    const candidates = db.map((s) => {
      let score = 0;
      if (s.metadata) {
        const queryColors = queryMeta.colors.map((c) => c.toLowerCase());
        const candidateColors = s.metadata.colors.map((c) => c.toLowerCase());
        const colorOverlap = queryColors.filter((c) => candidateColors.includes(c)).length;
        score += colorOverlap * 15;
        if (s.metadata.style && queryMeta.style && s.metadata.style.toLowerCase() === queryMeta.style.toLowerCase()) {
          score += 30;
        }
      }
      return { saree: s, localScore: score };
    });
    candidates.sort((a, b) => b.localScore - a.localScore);
    const topCandidates = candidates.slice(0, 12).map((c) => c.saree);
    const candidateParts = [];
    for (const cand of topCandidates) {
      const candPath = import_path.default.join(SAREES_DIR, cand.imageName);
      if (import_fs.default.existsSync(candPath)) {
        const candBase64 = import_fs.default.readFileSync(candPath, "base64");
        candidateParts.push({ text: `Candidate ID: ${cand.id} | SKU: ${cand.sku}` });
        candidateParts.push({
          inlineData: {
            mimeType: "image/jpeg",
            data: candBase64
          }
        });
      }
    }
    if (candidateParts.length === 0) {
      return res.status(500).json({ success: false, error: "Failed to load candidate images for matching" });
    }
    const now = Date.now();
    if (now - lastQuotaExceededTime < QUOTA_COOLDOWN_MS) {
      console.log("Quota cooldown is active. Falling back directly to attribute-based matching.");
      const fallbackMatches = candidates.slice(0, 4).map((c, i) => {
        const pct = Math.min(92, Math.max(45, Math.round(c.localScore / 75 * 85) - i * 6));
        return {
          id: c.saree.id,
          sku: c.saree.sku,
          percentage: pct,
          reason: `Metadata match: style "${c.saree.metadata?.style || "Saree"}" with similar color palette.`,
          imageName: c.saree.imageName,
          createdAt: c.saree.createdAt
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
      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: [
          {
            inlineData: {
              mimeType: "image/jpeg",
              data: queryBase64
            }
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
- 'reason': A concise, helpful explanation (maximum 15 words) for warehouse staff describing why it matches (e.g., "Identical gold border pattern and dark green body", "Similar body pattern but border colors are reversed").`
        ],
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: import_genai.Type.ARRAY,
            description: "Top matching saree catalogue items sorted by similarity",
            items: {
              type: import_genai.Type.OBJECT,
              properties: {
                id: { type: import_genai.Type.STRING },
                sku: { type: import_genai.Type.STRING },
                percentage: { type: import_genai.Type.INTEGER },
                reason: { type: import_genai.Type.STRING }
              },
              required: ["id", "sku", "percentage", "reason"]
            }
          }
        }
      });
      if (!response.text) {
        throw new Error("No response from visual comparison engine");
      }
      const matchesResult = JSON.parse(response.text.trim());
      const enrichedMatches = matchesResult.map((m) => {
        const matchSaree = db.find((s) => s.id === m.id);
        return {
          id: m.id,
          sku: m.sku,
          percentage: m.percentage,
          reason: m.reason,
          imageName: matchSaree ? matchSaree.imageName : "",
          createdAt: matchSaree ? matchSaree.createdAt : 0
        };
      });
      res.json({
        success: true,
        matches: enrichedMatches
      });
    } catch (apiError) {
      console.warn("Gemini API error during matching, using metadata matching fallback:", apiError);
      const errText = String(apiError.message || apiError);
      const isQuotaExceeded = errText.includes("quota") || errText.includes("429") || errText.includes("RESOURCE_EXHAUSTED");
      if (isQuotaExceeded) {
        lastQuotaExceededTime = Date.now();
      }
      const fallbackMatches = candidates.slice(0, 4).map((c, i) => {
        const pct = Math.min(92, Math.max(45, Math.round(c.localScore / 75 * 85) - i * 6));
        return {
          id: c.saree.id,
          sku: c.saree.sku,
          percentage: pct,
          reason: `Metadata match: style "${c.saree.metadata?.style || "Saree"}" and colors ${c.saree.metadata?.colors.join(", ") || "matching"}.`,
          imageName: c.saree.imageName,
          createdAt: c.saree.createdAt
        };
      });
      res.json({
        success: true,
        matches: fallbackMatches,
        fallback: true,
        quotaExceeded: isQuotaExceeded,
        warning: isQuotaExceeded ? "Gemini API Quota is exhausted (limit 20 free requests/day). Visual matching has fallen back to color/style attribute matching." : "Temporary API issue. Matches have fallen back to metadata color/style matching."
      });
    }
  } catch (error) {
    console.error("Match Saree Error:", error);
    res.status(500).json({ success: false, error: error.message });
  }
});
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await (0, import_vite.createServer)({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distPath = import_path.default.join(process.cwd(), "dist");
    app.use(import_express.default.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(import_path.default.join(distPath, "index.html"));
    });
  }
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}
startServer();
//# sourceMappingURL=server.cjs.map
