const mongoose = require('mongoose');

const fixtureSchema = new mongoose.Schema({
  home: { type: String, required: true },
  away: { type: String, required: true },
  gw: { type: String, default: 'GW1' },
  date: { type: String, default: '' },
  played: { type: Boolean, default: false },
  rescheduled: { type: Boolean, default: false },
  homeGoals: { type: Number, default: null },
  awayGoals: { type: Number, default: null }
}, { timestamps: true });

module.exports = mongoose.model('Fixture', fixtureSchema);
