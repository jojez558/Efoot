const express = require("express");
const router = express.Router();
const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const multer = require("multer");
const { Readable } = require("stream");
const cloudinary = require("cloudinary");
const adminAuth = require("../middleware/auth");

const Player = require("../models/Player");
const Fixture = require("../models/Fixture");
const Result = require("../models/Result");
const { News, Contact, Gallery, Settings } = require("../models/Other");

// ── Cloudinary setup ──────────────────────────────────────────────────────────
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

const uploadAvatar = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});
const uploadGallery = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

async function uploadBufferToCloudinary(buffer, folder, transformation) {
  return new Promise((resolve, reject) => {
    const uploadStream = cloudinary.v2.uploader.upload_stream(
      {
        folder,
        transformation,
        resource_type: "auto",
      },
      (error, result) => {
        if (error) return reject(error);
        resolve(result);
      },
    );
    Readable.from([buffer]).pipe(uploadStream);
  });
}

// ── ADMIN AUTH ────────────────────────────────────────────────────────────────
router.post("/admin/login", async (req, res) => {
  const { password } = req.body;
  if (!password || password !== process.env.ADMIN_PASSWORD) {
    return res.status(401).json({ error: "Wrong password" });
  }
  const token = jwt.sign({ isAdmin: true }, process.env.JWT_SECRET, {
    expiresIn: "12h",
  });
  res.json({ token });
});

// ── SETTINGS (public read) ────────────────────────────────────────────────────
router.get("/settings", async (req, res) => {
  try {
    const all = await Settings.find();
    const obj = {};
    all.forEach((s) => {
      obj[s.key] = s.value;
    });
    obj.leagueName =
      obj.leagueName || process.env.LEAGUE_NAME || "eFootball League";
    obj.season = obj.season || process.env.LEAGUE_SEASON || "Season 1";
    res.json(obj);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.put("/settings", adminAuth, async (req, res) => {
  try {
    const { leagueName, season, champions, mvp } = req.body;
    const updates = { leagueName, season, champions, mvp };
    for (const [key, value] of Object.entries(updates)) {
      if (value !== undefined)
        await Settings.findOneAndUpdate(
          { key },
          { key, value },
          { upsert: true },
        );
    }
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ── PLAYERS ───────────────────────────────────────────────────────────────────
router.get("/players", async (req, res) => {
  try {
    const players = await Player.find({ approved: true }).sort({ joinedAt: 1 });
    res.json(players);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.post("/players", uploadAvatar.single("avatar"), async (req, res) => {
  try {
    const { name, phone, team } = req.body;
    if (!name) return res.status(400).json({ error: "Name required" });
    const exists = await Player.findOne({
      name: new RegExp("^" + name + "$", "i"),
    });
    if (exists) return res.status(400).json({ error: "Name already taken" });
    const avatar = req.file ? req.file.path : "";
    const avatarPublicId = req.file ? req.file.filename : "";
    const player = await Player.create({
      name,
      phone,
      team,
      avatar,
      avatarPublicId,
    });
    res.status(201).json(player);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.delete("/players/:id", adminAuth, async (req, res) => {
  try {
    const p = await Player.findByIdAndDelete(req.params.id);
    if (!p) return res.status(404).json({ error: "Not found" });
    if (p.avatarPublicId)
      await cloudinary.uploader.destroy(p.avatarPublicId).catch(() => {});
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ── FIXTURES ──────────────────────────────────────────────────────────────────
router.get("/fixtures", async (req, res) => {
  try {
    const fixtures = await Fixture.find().sort({ gw: 1, createdAt: 1 });
    res.json(fixtures);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.post("/fixtures", adminAuth, async (req, res) => {
  try {
    const { home, away, gw, date } = req.body;
    if (!home || !away || home === away)
      return res.status(400).json({ error: "Invalid players" });
    const fix = await Fixture.create({ home, away, gw, date });
    res.status(201).json(fix);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.post("/fixtures/generate", adminAuth, async (req, res) => {
  try {
    const { startDate, gapDays } = req.body;
    const players = await Player.find({ approved: true });
    if (players.length < 2)
      return res.status(400).json({ error: "Need at least 2 players" });

    await Fixture.deleteMany({});

    const names = players.map((p) => p.name);
    if (names.length % 2 !== 0) names.push("BYE");
    const n = names.length,
      rounds = n - 1,
      half = n / 2;
    const sd = startDate ? new Date(startDate) : new Date();
    const gap = gapDays || 3;

    const fixtures = [];
    let offset = 0;
    for (let r = 0; r < rounds; r++) {
      const gw = "GW" + (r + 1);
      const md = new Date(sd);
      md.setDate(md.getDate() + offset);
      const dateStr = md.toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
      for (let i = 0; i < half; i++) {
        const h = names[i],
          a = names[n - 1 - i];
        if (h !== "BYE" && a !== "BYE") {
          fixtures.push({ home: h, away: a, gw, date: dateStr, played: false });
        }
      }
      names.splice(1, 0, names.pop());
      offset += gap;
    }
    await Fixture.insertMany(fixtures);
    res.json({ count: fixtures.length, rounds });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.patch("/fixtures/:id/tick", adminAuth, async (req, res) => {
  try {
    const fix = await Fixture.findById(req.params.id);
    if (!fix) return res.status(404).json({ error: "Not found" });
    fix.played = !fix.played;
    await fix.save();
    res.json(fix);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.patch("/fixtures/:id/reschedule", adminAuth, async (req, res) => {
  try {
    const { date } = req.body;
    const fix = await Fixture.findByIdAndUpdate(
      req.params.id,
      { date, rescheduled: true },
      { new: true },
    );
    res.json(fix);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.delete("/fixtures/:id", adminAuth, async (req, res) => {
  try {
    await Fixture.findByIdAndDelete(req.params.id);
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ── RESULTS ───────────────────────────────────────────────────────────────────
router.get("/results", async (req, res) => {
  try {
    const results = await Result.find().sort({ createdAt: -1 });
    res.json(results);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.post("/results", adminAuth, async (req, res) => {
  try {
    const { home, away, homeGoals, awayGoals, gw, date } = req.body;
    if (!home || !away || home === away)
      return res.status(400).json({ error: "Invalid players" });
    const result = await Result.create({
      home,
      away,
      homeGoals: +homeGoals,
      awayGoals: +awayGoals,
      gw,
      date,
    });
    // Auto-mark fixture as played
    const fix = await Fixture.findOne({
      $or: [
        { home, away },
        { home: away, away: home },
      ],
      played: false,
    });
    if (fix) {
      fix.played = true;
      fix.homeGoals = +homeGoals;
      fix.awayGoals = +awayGoals;
      await fix.save();
      result.fixture = fix._id;
      await result.save();
    }
    res.status(201).json(result);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.delete("/results/:id", adminAuth, async (req, res) => {
  try {
    await Result.findByIdAndDelete(req.params.id);
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ── NEWS ──────────────────────────────────────────────────────────────────────
router.get("/news", async (req, res) => {
  try {
    const news = await News.find().sort({ postedAt: -1 }).limit(20);
    res.json(news);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.post("/news", adminAuth, async (req, res) => {
  try {
    const { title, body, tag } = req.body;
    if (!title || !body)
      return res.status(400).json({ error: "Title and body required" });
    const tagClass =
      tag === "Result" ? "green" : tag === "Fixture" ? "yellow" : "blue";
    const news = await News.create({
      title,
      body,
      tag: tag || "Announcement",
      tagClass,
    });
    res.status(201).json(news);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.delete("/news/:id", adminAuth, async (req, res) => {
  try {
    await News.findByIdAndDelete(req.params.id);
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ── GALLERY ───────────────────────────────────────────────────────────────────
router.get("/gallery", async (req, res) => {
  try {
    const gallery = await Gallery.find().sort({ uploadedAt: -1 });
    res.json(gallery);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.post(
  "/gallery",
  adminAuth,
  uploadGallery.single("image"),
  async (req, res) => {
    try {
      console.log("gallery upload headers:", req.headers["content-type"]);
      console.log("gallery upload file:", req.file);
      console.log("gallery upload body:", req.body);
      if (!req.file)
        return res.status(400).json({ error: "No image uploaded" });
      const result = await uploadBufferToCloudinary(
        req.file.buffer,
        "efbl/gallery",
        undefined,
      );
      const item = await Gallery.create({
        url: result.secure_url || result.url,
        publicId: result.public_id,
        caption: req.body.caption || "",
      });
      res.status(201).json(item);
    } catch (e) {
      console.error("gallery upload error", e);
      res.status(500).json({ error: e.message });
    }
  },
);

router.delete("/gallery/:id", adminAuth, async (req, res) => {
  try {
    const item = await Gallery.findByIdAndDelete(req.params.id);
    if (item && item.publicId)
      await cloudinary.uploader.destroy(item.publicId).catch(() => {});
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ── CONTACT ───────────────────────────────────────────────────────────────────
router.post("/contact", async (req, res) => {
  try {
    const { name, message } = req.body;
    if (!name || !message)
      return res.status(400).json({ error: "Name and message required" });
    await Contact.create({ name, message });
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.get("/contact", adminAuth, async (req, res) => {
  try {
    const messages = await Contact.find().sort({ sentAt: -1 });
    res.json(messages);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ── VCF / ORIGINAL SITE ───────────────────────────────────────────────────────
// Store contacts (original site functionality)
const vcfContactSchema = require("mongoose").Schema;
let VcfContact;
try {
  VcfContact = require("mongoose").model("VcfContact");
} catch {
  const schema = new vcfContactSchema({
    name: String,
    phone: String,
    submittedAt: { type: Date, default: Date.now },
  });
  VcfContact = require("mongoose").model("VcfContact", schema);
}

router.post("/vcf/submit", async (req, res) => {
  try {
    const { name, phone } = req.body;
    if (!name || !phone)
      return res.status(400).json({ error: "Name and phone required" });
    const existing = await VcfContact.findOne({ phone });
    if (existing) {
      existing.name = name;
      await existing.save();
      return res.json({ ok: true, updated: true });
    }
    await VcfContact.create({ name, phone });
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.get("/vcf/contacts", adminAuth, async (req, res) => {
  try {
    const contacts = await VcfContact.find().sort({ submittedAt: -1 });
    res.json(contacts);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

module.exports = router;
