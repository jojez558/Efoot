const mongoose = require('mongoose');

const newsSchema = new mongoose.Schema({
  title: { type: String, required: true },
  body: { type: String, required: true },
  tag: { type: String, default: 'Announcement' },
  tagClass: { type: String, default: 'blue' },
  postedAt: { type: Date, default: Date.now }
}, { timestamps: true });

const contactSchema = new mongoose.Schema({
  name: { type: String, required: true },
  message: { type: String, required: true },
  read: { type: Boolean, default: false },
  sentAt: { type: Date, default: Date.now }
}, { timestamps: true });

const gallerySchema = new mongoose.Schema({
  url: { type: String, required: true },
  publicId: { type: String, default: '' },
  caption: { type: String, default: '' },
  uploadedAt: { type: Date, default: Date.now }
});

const settingsSchema = new mongoose.Schema({
  key: { type: String, unique: true },
  value: mongoose.Schema.Types.Mixed
});

module.exports = {
  News: mongoose.model('News', newsSchema),
  Contact: mongoose.model('Contact', contactSchema),
  Gallery: mongoose.model('Gallery', gallerySchema),
  Settings: mongoose.model('Settings', settingsSchema)
};
