const mongoose = require('mongoose');

const adminSchema = new mongoose.Schema({
  uid:         { type: String, required: true, unique: true },
  email:       { type: String, required: true },
  displayName: { type: String, required: true },
  adminLevel:  { type: String, enum: ['SUPER_ADMIN','MODERATOR'], required: true },
  active:      { type: Boolean, default: true },
  createdBy:   { type: String, required: true },
  createdAt:   { type: Date, default: Date.now },
  updatedAt:   { type: Date, default: Date.now },
}, { collection: 'admins' });

module.exports = mongoose.model('Admin', adminSchema);
