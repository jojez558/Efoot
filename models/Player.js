const mongoose = require('mongoose');

const playerSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  phone: { type: String, trim: true },
  team: { type: String, trim: true, default: '' },
  avatar: { type: String, default: '' }, // Cloudinary URL
  avatarPublicId: { type: String, default: '' },
  approved: { type: Boolean, default: true },
  joinedAt: { type: Date, default: Date.now }
}, { timestamps: true });

module.exports = mongoose.model('Player', playerSchema);
