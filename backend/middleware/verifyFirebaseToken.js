/**
 * Firebase ID-token verification middleware.
 *
 * verifyFirebaseToken   – verifies the Bearer token; attaches req.firebaseUid
 * requireActiveUser     – requires ACTIVE account in MongoDB; attaches req.mongoUser
 * requireAdmin          – requires ADMIN custom claim AND active admins document
 * requireApprovedMember – requires APPROVED profile with paymentStatus PAID
 *
 * NEVER trust UIDs, roles or Matrimony IDs supplied by the client.
 */
'use strict';

const { admin } = require('../config/firebaseAdmin');
const User  = require('../models/User');
const Admin = require('../models/Admin');

// ── 1. Token verification ─────────────────────────────────────────────────────

async function verifyFirebaseToken(req, res, next) {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Missing Authorization header.' });
  }
  try {
    const token   = header.slice('Bearer '.length).trim();
    const decoded = await admin.auth().verifyIdToken(token);
    req.firebaseUid   = decoded.uid;
    req.decodedToken  = decoded;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired Firebase token.' });
  }
}

// ── 2. Active-user guard ──────────────────────────────────────────────────────

async function requireActiveUser(req, res, next) {
  if (!req.firebaseUid) return res.status(401).json({ error: 'Not authenticated.' });
  try {
    const user = await User.findOne({ uid: req.firebaseUid }).lean();
    if (!user)                      return res.status(404).json({ error: 'User record not found.' });
    if (user.accountStatus !== 'ACTIVE') {
      return res.status(403).json({ error: `Account is ${user.accountStatus}.` });
    }
    req.mongoUser = user;
    next();
  } catch (err) { next(err); }
}

// ── 3. Admin guard ────────────────────────────────────────────────────────────

async function requireAdmin(req, res, next) {
  if (!req.decodedToken) return res.status(401).json({ error: 'Not authenticated.' });
  if (req.decodedToken.role !== 'ADMIN') {
    return res.status(403).json({ error: 'Admin role required.' });
  }
  try {
    const adminDoc = await Admin.findOne({ uid: req.firebaseUid, active: true }).lean();
    if (!adminDoc) return res.status(403).json({ error: 'Admin record not found or inactive.' });
    req.mongoAdmin = adminDoc;
    next();
  } catch (err) { next(err); }
}

// ── 4. Approved-member guard ──────────────────────────────────────────────────

async function requireApprovedMember(req, res, next) {
  if (!req.mongoUser) return res.status(401).json({ error: 'Not authenticated.' });
  try {
    const Profile = require('../models/Profile');
    const profile = await Profile.findOne({ uid: req.firebaseUid }).lean();
    if (!profile)                      return res.status(403).json({ error: 'Profile not found.' });
    if (profile.status !== 'APPROVED') return res.status(403).json({ error: `Profile status: ${profile.status}.` });
    if (profile.paymentStatus !== 'PAID') return res.status(403).json({ error: 'Payment required.' });
    req.mongoProfile = profile;
    next();
  } catch (err) { next(err); }
}

// Compatibility aliases used by route modules and the migration API.
const requireAuthenticatedUser = requireActiveUser;
const requireCommunityAdmin = requireAdmin;

module.exports = {
  verifyFirebaseToken,
  requireActiveUser,
  requireAuthenticatedUser,
  requireAdmin,
  requireCommunityAdmin,
  requireApprovedMember,
};
