const mongoose = require('mongoose');

const appSettingSchema = new mongoose.Schema({
  settingId: { type: String, required: true, unique: true },
  data:      { type: mongoose.Schema.Types.Mixed, required: true },
  updatedAt: { type: Date, default: Date.now },
}, { collection: 'appSettings' });

module.exports = mongoose.model('AppSetting', appSettingSchema);
