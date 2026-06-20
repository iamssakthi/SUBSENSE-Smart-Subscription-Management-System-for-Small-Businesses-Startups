const mongoose = require('mongoose');

const SettingsSchema = new mongoose.Schema({
  emailAlerts: {
    type: Boolean,
    default: false,
  },
  slackAlerts: {
    type: Boolean,
    default: false,
  },
  twoFactor: {
    type: Boolean,
    default: false,
  },
  currency: {
    type: String,
    default: 'USD',
  },
  weeklyReport: {
    type: Boolean,
    default: false,
  },
  dataRetention: {
    type: Number,
    default: 30,
  },
}, {
  timestamps: true,
});

module.exports = mongoose.model('Settings', SettingsSchema);
