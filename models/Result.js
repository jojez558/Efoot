const mongoose = require('mongoose');

const resultSchema = new mongoose.Schema({
  home: { type: String, required: true },
  away: { type: String, required: true },
  homeGoals: { type: Number, required: true },
  awayGoals: { type: Number, required: true },
  gw: { type: String, default: 'GW1' },
  date: { type: String, default: '' },
  fixture: { type: mongoose.Schema.Types.ObjectId, ref: 'Fixture', default: null }
}, { timestamps: true });

module.exports = mongoose.model('Result', resultSchema);
