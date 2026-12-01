/* Care2Mind Psychology – web server */
const fs = require("node:fs");
const path = require("node:path");

if (fs.existsSync(".env")) process.loadEnvFile(".env");

const express = require("express");
const publicApi = require("./src/publicApi");
const adminApi = require("./src/adminApi");

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const PUBLIC = path.join(__dirname, "public");

app.disable("x-powered-by");
if (process.env.TRUST_PROXY) app.set("trust proxy", process.env.TRUST_PROXY);

// Basic security headers
app.use((req, res, next) => {
  res.set({
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "X-Frame-Options": "SAMEORIGIN",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
  });
  next();
});

app.use(express.json({ limit: "20kb" }));

// API
app.use("/api", publicApi);
app.use("/api/admin", (req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
}, adminApi);
app.use("/api", (req, res) => res.status(404).json({ error: "Not found." }));

// Pages
app.get(["/", "/index.html"], (req, res) => res.sendFile(path.join(PUBLIC, "home.html")));
app.get("/about", (req, res) => res.sendFile(path.join(PUBLIC, "about.html")));
app.get("/admin", (req, res) => res.sendFile(path.join(PUBLIC, "admin.html")));
app.use(
  express.static(PUBLIC, {
    extensions: ["html"],
    setHeaders(res, filePath) {
      // Pages, styles and scripts: browser must check for a newer version every time.
      // Images can be cached for a day.
      res.set("Cache-Control", /.(html|css|js)$/.test(filePath) ? "no-cache" : "public, max-age=86400");
    },
  })
);

app.use((req, res) => res.status(404).sendFile(path.join(PUBLIC, "404.html")));

// Errors
app.use((err, req, res, next) => {
  if (err.type === "entity.parse.failed") return res.status(400).json({ error: "Invalid request body." });
  if (err.type === "entity.too.large") return res.status(413).json({ error: "Request is too large." });
  console.error(err);
  res.status(500).json({ error: "Something went wrong on our side. Please try again." });
});

app.listen(PORT, () => {
  console.log(`Care2Mind running at http://localhost:${PORT}  (admin: http://localhost:${PORT}/admin)`);
});
