//import app from "./src/app.js";

//const PORT = process.env.PORT || 3001;

//app.listen(PORT, () => {
  //console.log(`IncidentTracker API running on http://localhost:${PORT}`);
//});



const express = require("express");
const multer = require("multer");
const { parse } = require("csv-parse");
const cors = require("cors");

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());



let incidents = [];

// Allowed values
const allowedCategories = ["IT", "SAFETY", "FACILITIES", "OTHER"];
const allowedSeverity = ["LOW", "MEDIUM", "HIGH"];
const allowedStatus = ["OPEN", "INVESTIGATING", "RESOLVED"];


function generateId() {
  return Date.now().toString();
}


app.get("/health", (req, res) => {
  res.json({ status: "ok" });
});

app.get("/api/incidents", (req, res) => {
  res.json(incidents);
});

app.get("/api/incidents/:id", (req, res) => {
  const incident = incidents.find(i => i.id === req.params.id);

  if (!incident) {
    return res.status(404).json({ error: "Incident not found" });
  }

  res.json(incident);
});


app.post("/api/incidents", (req, res) => {
  const { title, description, category, severity } = req.body;

  // Validation
  if (!title || title.length < 5) {
    return res.status(400).json({ error: "Title must be at least 5 characters" });
  }

  if (!description || description.length < 10) {
    return res.status(400).json({ error: "Description must be at least 10 characters" });
  }

  if (!allowedCategories.includes(category)) {
    return res.status(400).json({ error: "Invalid category" });
  }

  if (!allowedSeverity.includes(severity)) {
    return res.status(400).json({ error: "Invalid severity" });
  }

  const newIncident = {
    id: generateId(),
    title,
    description,
    category,
    severity,
    status: "OPEN",
    reportedAt: new Date().toISOString()
  };

  incidents.push(newIncident);

  res.status(201).json(newIncident);
});

app.patch("/api/incidents/:id/status", (req, res) => {
  const { status } = req.body;

  const incident = incidents.find(i => i.id === req.params.id);

  if (!incident) {
    return res.status(404).json({ error: "Incident not found" });
  }

  // Check valid transition
  if (
    (incident.status === "OPEN" && status === "INVESTIGATING") ||
    (incident.status === "INVESTIGATING" && status === "RESOLVED")
  ) {
    incident.status = status;
    return res.json(incident);
  }

  return res.status(400).json({ error: "Invalid status transition" });
});


const upload = multer({ storage: multer.memoryStorage() });

app.post("/api/incidents/bulk-upload", upload.single("file"), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: "No file uploaded" });
  }

  let totalRows = 0;
  let created = 0;
  let skipped = 0;

  parse(req.file.buffer, { columns: true, trim: true }, (err, rows) => {
    if (err) {
      return res.status(400).json({ error: "Invalid CSV format" });
    }

    rows.forEach(row => {
      totalRows++;

      const { title, description, category, severity } = row;

      if (
        title?.length >= 5 &&
        description?.length >= 10 &&
        allowedCategories.includes(category) &&
        allowedSeverity.includes(severity)
      ) {
        incidents.push({
          id: generateId(),
          title,
          description,
          category,
          severity,
          status: "OPEN",
          reportedAt: new Date().toISOString()
        });

        created++;
      } else {
        skipped++;
      }
    });

    res.json({ totalRows, created, skipped });
  });
});

// ================================
// START SERVER
// ================================
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});

