'use strict';

const express = require('express');
const mongoose = require('mongoose');
const { v4: uuid } = require('uuid');

const router = express.Router();
const User = require('../models/User');
const Profile = require('../models/Profile');
const Payment = require('../models/Payment');
const EventPayment = require('../models/EventPayment');
const Event = require('../models/Event');
const EventRegistration = require('../models/EventRegistration');
const Shortlist = require('../models/Shortlist');
const ContactRequest = require('../models/ContactRequest');
const Conversation = require('../models/Conversation');
const Message = require('../models/Message');
const Notification = require('../models/Notification');
const Report = require('../models/Report');
const AuditLog = require('../models/AuditLog');
const ProcessedWebhookEvent = require('../models/ProcessedWebhookEvent');
const ProfilePrivate = require('../models/ProfilePrivate');
const { getRazorpayInstance } = require('../config/razorpay');
const { emitUnreadCount } = require('../services/realtimeService');
const { isAuthorizedChatAttachment } = require('../utils/chatAttachment');
const {
  verifyRazorpayPaymentSignature,
  verifyRazorpayWebhookSignature,
} = require('../services/paymentVerification');
const {
  generateMatrimonyId,
  generateReceiptNumber,
  generateEventRegistrationId,
} = require('../utils/matrimonyId');
const {
  verifyFirebaseToken,
  requireActiveUser,
  requireAdmin,
  requireApprovedMember,
} = require('../middleware/verifyFirebaseToken');

function emitMessage(io, recipientUid, senderUid, message) {
  if (!io) return;
  io.to(`user:${recipientUid}`).emit('message:new', message);
  io.to(`user:${senderUid}`).emit('message:sent', message);
  emitUnreadCount(io, recipientUid).catch(err => console.error('Unread count update failed:', err.message));
}

function isNonEmptyString(value, maxLength = 100) {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= maxLength;
}

async function finalizeMatrimonyPayment(payment, razorpayPaymentId, flags) {
  if (payment.razorpayPaymentId && payment.razorpayPaymentId !== razorpayPaymentId) {
    const error = new Error('Payment order was already completed with a different payment.');
    error.status = 409;
    throw error;
  }
  if (!payment.receiptNumber) {
    const receiptNumber = await generateReceiptNumber();
    await Payment.updateOne(
      { _id: payment._id, receiptNumber: null },
      { $set: { receiptNumber } }
    );
    payment = await Payment.findById(payment._id);
  }
  await Payment.updateOne(
    { _id: payment._id, $or: [{ razorpayPaymentId: null }, { razorpayPaymentId }] },
    { $set: {
      status: 'SUCCESS',
      razorpayPaymentId,
      razorpaySignatureVerified: Boolean(payment.razorpaySignatureVerified || flags.signature),
      webhookVerified: Boolean(payment.webhookVerified || flags.webhook),
      webhookEventId: flags.eventId || payment.webhookEventId,
      verifiedAt: payment.verifiedAt || new Date(),
      updatedAt: new Date(),
    } }
  );
  const profile = await Profile.findOne({ uid: payment.uid });
  if (!profile) {
    const error = new Error('Payment recorded, but the member profile is missing.');
    error.status = 409;
    throw error;
  }
  if (!profile.matrimonyId) {
    const candidateId = await generateMatrimonyId();
    await Profile.updateOne(
      { uid: payment.uid, $or: [{ matrimonyId: null }, { matrimonyId: { $exists: false } }] },
      { $set: { matrimonyId: candidateId, matrimonyIdNormalized: candidateId.toUpperCase() } }
    );
  }
  await Profile.updateOne(
    { uid: payment.uid, matrimonyId: { $ne: null } },
    { $set: {
      status: 'PENDING_APPROVAL',
      paymentStatus: 'PAID',
      submittedAt: new Date(),
      updatedAt: new Date(),
    } }
  );
  return Payment.findById(payment._id).lean();
}

const auth = [verifyFirebaseToken, requireActiveUser];

router.get('/auth/me', ...auth, async (req, res, next) => {
  try {
    const adminRecord = await require('../models/Admin').findOne({
      uid: req.firebaseUid,
      active: true,
    }).lean();
    res.json({
      initialized: true,
      uid: req.firebaseUid,
      role: adminRecord ? 'ADMIN' : req.mongoUser.role,
      accountStatus: req.mongoUser.accountStatus,
      emailVerified: Boolean(req.decodedToken.email_verified),
      phoneVerified: Boolean(req.decodedToken.phone_number),
      adminActive: Boolean(adminRecord),
      adminLevel: adminRecord?.adminLevel || null,
      user: req.mongoUser,
    });
  } catch (err) { next(err); }
});

router.post('/auth/sync-user', verifyFirebaseToken, async (req, res, next) => {
  try {
    const { role, displayName, phoneNumber, preferredLanguage } = req.body;
    if (!['BRIDE', 'GROOM'].includes(role)) {
      return res.status(400).json({ error: 'Invalid role.' });
    }
    const existing = await User.findOne({ uid: req.firebaseUid });
    if (existing && existing.role === 'ADMIN') {
      return res.status(403).json({ error: 'Administrator accounts cannot be synchronized as members.' });
    }
    if (existing && existing.role !== role) {
      return res.status(409).json({ error: 'Account role cannot be changed after registration.' });
    }
    const user = existing || new User({
      uid: req.firebaseUid,
      role,
      accountStatus: 'ACTIVE',
      createdAt: new Date(),
    });
    user.displayName = displayName || req.decodedToken.name || user.displayName || 'Member';
    user.email = req.decodedToken.email || user.email || null;
    user.phoneNumber = phoneNumber || req.decodedToken.phone_number || user.phoneNumber || null;
    user.preferredLanguage = preferredLanguage === 'ta' ? 'ta' : 'en';
    user.updatedAt = new Date();
    await user.save();
    res.json({ user });
  } catch (err) { next(err); }
});

router.get('/profiles/me', ...auth, async (req, res, next) => {
  try {
    const profile = await Profile.findOne({ uid: req.firebaseUid }).lean();
    res.json(profile || null);
  } catch (err) { next(err); }
});

router.get('/profiles/me/private', ...auth, async (req, res, next) => {
  try {
    const privateProfile = await ProfilePrivate.findOne({ uid: req.firebaseUid }).lean();
    res.json(privateProfile || null);
  } catch (err) { next(err); }
});

router.get('/profiles', ...auth, requireApprovedMember, async (req, res, next) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
    const skip = (page - 1) * limit;
    const query = { status: 'APPROVED', isDiscoverable: true };
    if (req.query.gender) {
      if (!['MALE', 'FEMALE'].includes(req.query.gender)) return res.status(400).json({ error: 'Invalid gender filter.' });
      query.gender = req.query.gender;
    }
    if (req.query.city) {
      if (!isNonEmptyString(req.query.city, 80)) return res.status(400).json({ error: 'Invalid city filter.' });
      query.currentCity = req.query.city;
    }
    const [items, total] = await Promise.all([
      Profile.find(query).select('-searchKeywords').sort({ approvedAt: -1 }).skip(skip).limit(limit).lean(),
      Profile.countDocuments(query),
    ]);
    res.json({ items, page, limit, total });
  } catch (err) { next(err); }
});

router.get('/profiles/:id', ...auth, async (req, res, next) => {
  try {
    const profile = await Profile.findOne({
      $or: [
        { uid: req.params.id },
        { matrimonyId: req.params.id },
      ],
    }).lean();
    if (!profile) return res.status(404).json({ error: 'Profile not found.' });
    if (profile.uid !== req.firebaseUid &&
        (profile.status !== 'APPROVED' || !profile.isDiscoverable)) {
      return res.status(403).json({ error: 'Profile is not discoverable.' });
    }
    res.json(profile);
  } catch (err) { next(err); }
});

router.post('/profiles', ...auth, async (req, res, next) => {
  try {
    if (await Profile.exists({ uid: req.firebaseUid })) {
      return res.status(409).json({ error: 'Profile already exists.' });
    }
    const allowed = { ...req.body };
    [
      'uid', 'matrimonyId', 'matrimonyIdNormalized', 'role', 'gender', 'status',
      'isDiscoverable', 'isVerified', 'verificationBadge', 'paymentStatus',
      'submittedAt', 'approvedAt', 'approvedBy', 'rejectionReason',
      'createdAt', 'updatedAt', 'searchKeywords',
    ].forEach(field => delete allowed[field]);
    const profile = await Profile.create({
      ...allowed,
      uid: req.firebaseUid,
      role: req.mongoUser.role,
      gender: req.mongoUser.role === 'BRIDE' ? 'FEMALE' : 'MALE',
      status: 'DRAFT',
      isDiscoverable: false,
    });
    res.status(201).json(profile);
  } catch (err) { next(err); }
});

router.patch('/profiles/:id', ...auth, async (req, res, next) => {
  try {
    const targetUid = req.params.id === 'me' ? req.firebaseUid : req.params.id;
    if (targetUid !== req.firebaseUid) return res.status(403).json({ error: 'Cannot edit another member profile.' });
    const forbidden = [
      'uid', 'matrimonyId', 'role', 'gender', 'status', 'isDiscoverable',
      'paymentStatus', 'approvedAt', 'approvedBy', 'isVerified', 'verificationBadge',
    ];
    const update = Object.fromEntries(
      Object.entries(req.body || {}).filter(([field]) =>
        Profile.schema.path(field) && !forbidden.includes(field) && !field.startsWith('$') && !field.includes('.')
      )
    );
    if (!Object.keys(update).length) return res.status(400).json({ error: 'No editable profile fields provided.' });
    update.updatedAt = new Date();
    const profile = await Profile.findOneAndUpdate(
      { uid: req.firebaseUid },
      { $set: update },
      { new: true, runValidators: true }
    );
    if (!profile) return res.status(404).json({ error: 'Profile not found.' });
    res.json(profile);
  } catch (err) { next(err); }
});

router.delete('/profiles/:id', ...auth, async (req, res, next) => {
  try {
    if (req.params.id !== 'me' && req.params.id !== req.firebaseUid) {
      return res.status(403).json({ error: 'Cannot deactivate another member profile.' });
    }
    const profile = await Profile.findOneAndUpdate(
      { uid: req.firebaseUid },
      { $set: { status: 'DEACTIVATED', isDiscoverable: false, updatedAt: new Date() } },
      { new: true }
    );
    if (!profile) return res.status(404).json({ error: 'Profile not found.' });
    res.json(profile);
  } catch (err) { next(err); }
});

router.get('/search', ...auth, requireApprovedMember, async (req, res, next) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
    const query = { status: 'APPROVED', isDiscoverable: true };
    if (req.query.gender) {
      if (!['MALE', 'FEMALE'].includes(req.query.gender)) return res.status(400).json({ error: 'Invalid gender filter.' });
      query.gender = req.query.gender;
    }
    if (req.query.ageMin || req.query.ageMax) {
      query.age = {};
      if (req.query.ageMin) {
        const value = Number(req.query.ageMin);
        if (!Number.isInteger(value) || value < 18 || value > 100) return res.status(400).json({ error: 'Invalid ageMin.' });
        query.age.$gte = value;
      }
      if (req.query.ageMax) {
        const value = Number(req.query.ageMax);
        if (!Number.isInteger(value) || value < 18 || value > 100) return res.status(400).json({ error: 'Invalid ageMax.' });
        query.age.$lte = value;
      }
      if (query.age.$gte && query.age.$lte && query.age.$gte > query.age.$lte) {
        return res.status(400).json({ error: 'ageMin cannot exceed ageMax.' });
      }
    }
    if (req.query.city) {
      const city = String(req.query.city).slice(0, 80).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      query.currentCity = new RegExp(`^${city}$`, 'i');
    }
    if (req.query.rasi) query.rasi = req.query.rasi;
    if (req.query.nakshatra) query.nakshatra = req.query.nakshatra;
    const [items, total] = await Promise.all([
      Profile.find(query).sort({ approvedAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      Profile.countDocuments(query),
    ]);
    res.json({ items, page, limit, total });
  } catch (err) { next(err); }
});

router.get('/matches', ...auth, requireApprovedMember, async (req, res, next) => {
  try {
    const own = req.mongoProfile;
    const gender = own.gender === 'FEMALE' ? 'MALE' : 'FEMALE';
    const items = await Profile.find({
      gender,
      status: 'APPROVED',
      isDiscoverable: true,
      uid: { $ne: req.firebaseUid },
    }).sort({ approvedAt: -1 }).limit(20).lean();
    res.json({ items });
  } catch (err) { next(err); }
});

router.get('/shortlists', ...auth, async (req, res, next) => {
  try {
    const items = await Shortlist.find({ ownerUid: req.firebaseUid }).sort({ createdAt: -1 }).lean();
    res.json({ items });
  } catch (err) { next(err); }
});

router.post('/shortlists', ...auth, async (req, res, next) => {
  try {
    const { targetUid } = req.body;
    if (!isNonEmptyString(targetUid, 128) || targetUid === req.firebaseUid) {
      return res.status(400).json({ error: 'Valid targetUid is required.' });
    }
    if (!await Profile.exists({ uid: targetUid, status: 'APPROVED', isDiscoverable: true })) {
      return res.status(404).json({ error: 'Discoverable profile not found.' });
    }
    const item = await Shortlist.findOneAndUpdate(
      { ownerUid: req.firebaseUid, targetUid },
      { $setOnInsert: { ownerUid: req.firebaseUid, targetUid, createdAt: new Date() } },
      { upsert: true, new: true, runValidators: true }
    );
    res.status(201).json(item);
  } catch (err) { next(err); }
});

router.delete('/shortlists/:id', ...auth, async (req, res, next) => {
  try {
    const result = await Shortlist.findOneAndDelete({ $or: [
      { _id: req.params.id, ownerUid: req.firebaseUid },
      { targetUid: req.params.id, ownerUid: req.firebaseUid },
    ] });
    if (!result) return res.status(404).json({ error: 'Shortlist item not found.' });
    res.status(204).end();
  } catch (err) { next(err); }
});

router.post('/contact-requests', ...auth, requireApprovedMember, async (req, res, next) => {
  try {
    const { receiverUid, message } = req.body;
    if (!isNonEmptyString(receiverUid, 128) || receiverUid === req.firebaseUid) {
      return res.status(400).json({ error: 'Valid receiverUid is required.' });
    }
    const [receiverProfile, existing] = await Promise.all([
      Profile.findOne({ uid: receiverUid, status: 'APPROVED', isDiscoverable: true }).lean(),
      ContactRequest.findOne({ senderUid: req.firebaseUid, receiverUid, status: { $in: ['PENDING', 'ACCEPTED'] } }).lean(),
    ]);
    if (!receiverProfile) return res.status(404).json({ error: 'Receiver profile not found.' });
    if (existing) return res.status(409).json({ error: 'An active contact request already exists.' });
    const requestId = uuid();
    const request = await ContactRequest.create({
      requestId,
      senderUid: req.firebaseUid,
      receiverUid,
      senderMatrimonyId: req.mongoProfile.matrimonyId,
      receiverMatrimonyId: receiverProfile.matrimonyId,
      message: String(message || '').slice(0, 1000),
    });
    res.status(201).json(request);
  } catch (err) { next(err); }
});

router.patch('/contact-requests/:id', ...auth, async (req, res, next) => {
  try {
    const request = await ContactRequest.findOne({ requestId: req.params.id });
    if (!request) return res.status(404).json({ error: 'Contact request not found.' });
    if (request.receiverUid !== req.firebaseUid && request.senderUid !== req.firebaseUid) {
      return res.status(403).json({ error: 'Not authorized for this request.' });
    }
    if (!['ACCEPTED', 'REJECTED', 'CANCELLED'].includes(req.body.status)) {
      return res.status(400).json({ error: 'Invalid status.' });
    }
    if (req.body.status !== 'CANCELLED' && request.receiverUid !== req.firebaseUid) {
      return res.status(403).json({ error: 'Only the receiver can accept or reject.' });
    }
    if (req.body.status === 'CANCELLED' && request.senderUid !== req.firebaseUid) {
      return res.status(403).json({ error: 'Only the sender can cancel.' });
    }
    request.status = req.body.status;
    request.respondedAt = new Date();
    request.updatedAt = new Date();
    await request.save();
    if (request.status === 'ACCEPTED') {
      await Conversation.findOneAndUpdate(
        { contactRequestId: request.requestId },
        {
          $setOnInsert: {
            conversationId: uuid(),
            participantUids: [request.senderUid, request.receiverUid],
            contactRequestId: request.requestId,
            conversationStatus: 'ACTIVE',
            createdAt: new Date(),
          },
        },
        { upsert: true, new: true }
      );
    }
    res.json(request);
  } catch (err) { next(err); }
});

router.get('/conversations', ...auth, async (req, res, next) => {
  try {
    const items = await Conversation.find({ participantUids: req.firebaseUid }).sort({ lastMessageAt: -1 }).lean();
    res.json({ items });
  } catch (err) { next(err); }
});

router.get('/conversations/:id/messages', ...auth, async (req, res, next) => {
  try {
    const conversation = await Conversation.findOne({
      conversationId: req.params.id,
      participantUids: req.firebaseUid,
      conversationStatus: 'ACTIVE',
    }).lean();
    if (!conversation) return res.status(404).json({ error: 'Conversation not found.' });
    const request = await ContactRequest.findOne({
      requestId: conversation.contactRequestId,
      status: 'ACCEPTED',
    }).lean();
    if (!request) return res.status(403).json({ error: 'Messaging requires an accepted contact request.' });
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 50));
    if (req.query.cursor && String(req.query.cursor).length > 2048) {
    return res.status(400).json({ error: 'Invalid message cursor.' });
    }
    const query = {
      conversationId: req.params.id,
      deletedForAll: false,
      deletedForUids: { $ne: req.firebaseUid },
    };
    if (req.query.cursor) {
      let cursor;
      try { cursor = JSON.parse(Buffer.from(String(req.query.cursor), 'base64url').toString('utf8')); }
      catch (_err) { return res.status(400).json({ error: 'Invalid message cursor.' }); }
      const createdAt = new Date(cursor.createdAt);
      if (!mongoose.Types.ObjectId.isValid(cursor.id) || Number.isNaN(createdAt.getTime())) {
        return res.status(400).json({ error: 'Invalid message cursor.' });
      }
      query.$or = [
        { createdAt: { $lt: createdAt } },
        { createdAt, _id: { $lt: new mongoose.Types.ObjectId(cursor.id) } },
      ];
    }
    const items = await Message.find(query).sort({ createdAt: -1, _id: -1 }).limit(limit + 1).lean();
    const hasMore = items.length > limit;
    if (hasMore) items.pop();
    const ordered = items.reverse();
    const oldest = ordered[0];
    const nextCursor = hasMore && oldest
      ? Buffer.from(JSON.stringify({ createdAt: oldest.createdAt, id: oldest._id }), 'utf8').toString('base64url')
      : null;
    res.json({ items: ordered, limit, nextCursor });
  } catch (err) { next(err); }
});

router.post('/conversations/:id/messages', ...auth, async (req, res, next) => {
  try {
    const conversation = await Conversation.findOne({
      conversationId: req.params.id,
      participantUids: req.firebaseUid,
      conversationStatus: 'ACTIVE',
    });
    if (!conversation) return res.status(404).json({ error: 'Active conversation not found.' });
    const request = await ContactRequest.findOne({ requestId: conversation.contactRequestId, status: 'ACCEPTED' }).lean();
    if (!request) return res.status(403).json({ error: 'Messaging requires an accepted contact request.' });
    const recipientUid = conversation.participantUids.find(uid => uid !== req.firebaseUid);
    if (req.body.messageText != null && typeof req.body.messageText !== 'string') {
      return res.status(400).json({ error: 'messageText must be a string.' });
    }
    const messageText = String(req.body.messageText || '').slice(0, 5000);
    const hasAttachment = req.body.attachmentUrl != null || req.body.attachmentPath != null;
    const messageType = req.body.messageType || 'TEXT';
    if (!['TEXT', 'IMAGE'].includes(messageType)) {
      return res.status(400).json({ error: 'Invalid message type.' });
    }
    if (hasAttachment && messageType !== 'IMAGE') {
      return res.status(400).json({ error: 'Attachments require an image message.' });
    }
    if (messageType === 'IMAGE' && !hasAttachment) {
      return res.status(400).json({ error: 'Image attachment is required.' });
    }
    if (hasAttachment) {
      const bucket = process.env.FIREBASE_STORAGE_BUCKET;
      if (!bucket) return res.status(503).json({ error: 'Chat attachment storage is not configured.' });
      if (!isAuthorizedChatAttachment({
        attachmentPath: req.body.attachmentPath,
        attachmentUrl: req.body.attachmentUrl,
        conversationId: conversation.conversationId,
        uid: req.firebaseUid,
        bucket: bucket.replace(/^gs:\/\//, '').replace(/\/$/, ''),
      })) {
        return res.status(400).json({ error: 'Invalid chat attachment.' });
      }
    }
    if (!messageText && !hasAttachment) return res.status(400).json({ error: 'Message content is required.' });
    const message = await Message.create({
      messageId: uuid(),
      conversationId: conversation.conversationId,
      participantUids: conversation.participantUids,
      senderUid: req.firebaseUid,
      recipientUid,
      messageType,
      messageText,
      attachmentUrl: hasAttachment ? req.body.attachmentUrl : null,
      attachmentPath: hasAttachment ? req.body.attachmentPath : null,
    });
    await Conversation.updateOne(
      { _id: conversation._id },
      { $set: {
        lastMessage: messageText || 'Image',
        lastMessageType: message.messageType,
        lastMessageAt: message.createdAt,
        lastMessageSenderUid: req.firebaseUid,
        updatedAt: new Date(),
      } }
    );
    emitMessage(req.app.get('io'), recipientUid, req.firebaseUid, message.toObject());
    res.status(201).json(message);
  } catch (err) { next(err); }
});

router.patch('/messages/:id/read', ...auth, async (req, res, next) => {
  try {
    const message = await Message.findOneAndUpdate(
      { messageId: req.params.id, recipientUid: req.firebaseUid },
      { $set: { deliveryStatus: 'READ', readAt: new Date(), deliveredAt: new Date() } },
      { new: true }
    );
    if (!message) return res.status(404).json({ error: 'Message not found.' });
    const io = req.app.get('io');
    io?.to(`user:${message.senderUid}`).emit('message:receipt', {
      messageId: message.messageId,
      conversationId: message.conversationId,
      status: 'READ',
    });
    await emitUnreadCount(io, req.firebaseUid);
    res.json(message);
  } catch (err) { next(err); }
});

router.get('/events', async (req, res, next) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
    const query = { eventStatus: 'PUBLISHED' };
    if (req.query.city) {
      const city = String(req.query.city).slice(0, 80).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      query.city = new RegExp(`^${city}$`, 'i');
    }
    const [items, total] = await Promise.all([
      Event.find(query).sort({ eventDate: 1 }).skip((page - 1) * limit).limit(limit).lean(),
      Event.countDocuments(query),
    ]);
    res.json({ items, page, limit, total });
  } catch (err) { next(err); }
});

router.get('/events/:id', async (req, res, next) => {
  try {
    const event = await Event.findOne({ eventId: req.params.id, eventStatus: 'PUBLISHED' }).lean();
    if (!event) return res.status(404).json({ error: 'Event not found.' });
    res.json(event);
  } catch (err) { next(err); }
});

router.post('/events', ...auth, requireAdmin, async (req, res, next) => {
  try {
    const event = await Event.create({
      ...req.body,
      eventId: uuid(),
      eventStatus: req.body.eventStatus || 'DRAFT',
      availableSeats: req.body.capacity,
      createdBy: req.firebaseUid,
    });
    res.status(201).json(event);
  } catch (err) { next(err); }
});

router.patch('/events/:id', ...auth, requireAdmin, async (req, res, next) => {
  try {
    const forbidden = ['eventId', 'createdBy', 'createdAt', 'availableSeats'];
    const update = { ...req.body, updatedAt: new Date() };
    forbidden.forEach(field => delete update[field]);
    const event = await Event.findOneAndUpdate(
      { eventId: req.params.id },
      { $set: update },
      { new: true, runValidators: true }
    );
    if (!event) return res.status(404).json({ error: 'Event not found.' });
    res.json(event);
  } catch (err) { next(err); }
});

router.post('/events/:id/register', ...auth, requireApprovedMember, async (req, res, next) => {
  try {
    const event = await Event.findOne({ eventId: req.params.id, eventStatus: 'PUBLISHED' });
    if (!event) return res.status(404).json({ error: 'Event not published or not found.' });
    if (event.registrationDeadline && new Date(event.registrationDeadline) < new Date()) {
      return res.status(409).json({ error: 'Event registration deadline has passed.' });
    }
    const accompanyingMembers = Array.isArray(req.body.accompanyingMembers)
      ? req.body.accompanyingMembers
      : [];
    if (!event.allowAccompanyingFamily && accompanyingMembers.length) {
      return res.status(400).json({ error: 'Accompanying family members are not allowed.' });
    }
    if (accompanyingMembers.length > event.maxFamilyMembers) {
      return res.status(400).json({ error: 'Too many accompanying family members.' });
    }
    if (accompanyingMembers.some(member =>
      !isNonEmptyString(member?.name, 120) || !isNonEmptyString(member?.relation, 60)
    )) {
      return res.status(400).json({ error: 'Each accompanying member needs a name and relationship.' });
    }
    const existing = await EventRegistration.findOne({ eventId: event.eventId, userUid: req.firebaseUid });
    if (existing) return res.status(409).json({ error: 'Already registered for this event.' });
    const seatsReserved = 1 + accompanyingMembers.length;
    const eventRegistrationId = await generateEventRegistrationId();
    const registrationPayload = {
      registrationId: uuid(),
      eventRegistrationId,
      eventId: event.eventId,
      eventName: event.eventName,
      eventDate: event.eventDate,
      startTime: event.startTime,
      eventVenue: event.venue,
      eventCity: event.city,
      userUid: req.firebaseUid,
      matrimonyId: req.mongoProfile.matrimonyId,
      participantType: req.mongoProfile.role,
      participantDetails: req.body.participantDetails,
      accompanyingMembers,
      seatsReserved,
      baseFeeInr: event.registrationFeeInr,
      familyFeeInr: accompanyingMembers.length * (event.accompanyingFamilyFeeInr || 0),
      totalAmountInr: event.registrationFeeInr + accompanyingMembers.length * (event.accompanyingFamilyFeeInr || 0),
    };
    const session = await mongoose.startSession();
    let registration;
    try {
      await session.withTransaction(async () => {
        const reserved = await Event.findOneAndUpdate(
          { eventId: event.eventId, availableSeats: { $gte: seatsReserved } },
          { $inc: { availableSeats: -seatsReserved } },
          { new: true, session }
        );
        if (!reserved) {
          const error = new Error('Not enough seats available.');
          error.status = 409;
          throw error;
        }
        [registration] = await EventRegistration.create([registrationPayload], { session });
      });
    } catch (err) {
      if (err.code === 11000) return res.status(409).json({ error: 'Already registered for this event.' });
      throw err;
    } finally {
      await session.endSession();
    }
    res.status(201).json(registration);
  } catch (err) { next(err); }
});

router.post('/payments/matrimony/create-order', ...auth, async (req, res, next) => {
  try {
    const existing = await Payment.findOne({ uid: req.firebaseUid, purpose: 'MATRIMONY_PROFILE_REGISTRATION', status: 'SUCCESS' }).lean();
    if (existing) return res.status(409).json({ error: 'Registration fee already paid.' });
    const razorpay = getRazorpayInstance();
    const order = await razorpay.orders.create({
      amount: 10000,
      currency: 'INR',
      receipt: `TM-${req.firebaseUid.slice(0, 12)}-${Date.now()}`,
    });
    await Payment.create({
      paymentId: uuid(),
      orderId: order.id,
      razorpayOrderId: order.id,
      uid: req.firebaseUid,
      memberName: req.mongoUser.displayName,
      purpose: 'MATRIMONY_PROFILE_REGISTRATION',
      amountInr: 100,
      amountPaise: 10000,
      currency: 'INR',
      status: 'CREATED',
    });
    res.status(201).json({ orderId: order.id, amount: order.amount, currency: order.currency, keyId: process.env.RAZORPAY_KEY_ID });
  } catch (err) { next(err); }
});

router.post('/payments/matrimony/verify', ...auth, async (req, res, next) => {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;
    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({ error: 'Incomplete Razorpay verification payload.' });
    }
    if (!verifyRazorpayPaymentSignature(
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      process.env.RAZORPAY_KEY_SECRET
    )) {
      return res.status(400).json({ error: 'Invalid Razorpay signature.' });
    }
    const payment = await Payment.findOne({ razorpayOrderId: razorpay_order_id, uid: req.firebaseUid });
    if (!payment) return res.status(404).json({ error: 'Payment order not found.' });
    const completed = await finalizeMatrimonyPayment(payment, razorpay_payment_id, { signature: true });
    res.json({ success: true, receiptNumber: completed.receiptNumber });
  } catch (err) { next(err); }
});

router.post('/payments/events/create-order', ...auth, requireApprovedMember, async (req, res, next) => {
  try {
    const registration = await EventRegistration.findOne({
      $or: [
        { registrationId: req.body.registrationId },
        { eventRegistrationId: req.body.registrationId },
      ],
      userUid: req.firebaseUid,
    });
    if (!registration) return res.status(404).json({ error: 'Event registration not found.' });
    if (registration.paymentStatus === 'SUCCESS') return res.status(409).json({ error: 'Event fee already paid.' });
    const razorpay = getRazorpayInstance();
    const amountPaise = Math.round(registration.totalAmountInr * 100);
    const order = await razorpay.orders.create({
      amount: amountPaise,
      currency: 'INR',
      receipt: registration.eventRegistrationId || registration.registrationId,
    });
    await EventPayment.create({
      paymentId: uuid(),
      orderId: order.id,
      razorpayOrderId: order.id,
      userUid: req.firebaseUid,
      matrimonyId: req.mongoProfile.matrimonyId,
      eventId: registration.eventId,
      registrationId: registration.registrationId,
      paymentPurpose: 'COMMUNITY_EVENT_REGISTRATION',
      amountInr: registration.totalAmountInr,
      amountPaise,
      currency: 'INR',
      paymentStatus: 'CREATED',
    });
    res.status(201).json({ orderId: order.id, amount: order.amount, currency: order.currency, keyId: process.env.RAZORPAY_KEY_ID });
  } catch (err) { next(err); }
});

router.post('/payments/events/verify', ...auth, async (req, res, next) => {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;
    if (![razorpay_order_id, razorpay_payment_id, razorpay_signature].every(value => isNonEmptyString(value, 200))) {
      return res.status(400).json({ error: 'Incomplete Razorpay verification payload.' });
    }
    if (!verifyRazorpayPaymentSignature(
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      process.env.RAZORPAY_KEY_SECRET
    )) {
      return res.status(400).json({ error: 'Invalid Razorpay signature.' });
    }
    const payment = await EventPayment.findOne({ razorpayOrderId: razorpay_order_id, userUid: req.firebaseUid });
    if (!payment) return res.status(404).json({ error: 'Event payment order not found.' });
    if (payment.razorpayPaymentId && payment.razorpayPaymentId !== razorpay_payment_id) {
      return res.status(409).json({ error: 'Payment order was already completed with a different payment.' });
    }
    payment.paymentStatus = 'SUCCESS';
    payment.razorpayPaymentId = razorpay_payment_id;
    payment.razorpaySignatureVerified = true;
    payment.verifiedAt = payment.verifiedAt || new Date();
    payment.updatedAt = new Date();
    await payment.save();
    const registration = await EventRegistration.findOneAndUpdate(
      {
        registrationId: payment.registrationId,
        userUid: req.firebaseUid,
        registrationStatus: { $ne: 'REFUNDED' },
      },
      { $set: {
        paymentStatus: 'SUCCESS',
        paymentId: payment.paymentId,
        registrationStatus: 'CONFIRMED',
        updatedAt: new Date(),
      }, $setOnInsert: { qrTokenReference: uuid() } },
      { new: true }
    );
    if (registration && !registration.qrTokenReference) {
      registration.qrTokenReference = uuid();
      await registration.save();
    }
    res.json({ success: true });
  } catch (err) { next(err); }
});

router.post('/payments/webhook', async (req, res, next) => {
  try {
    const signature = req.headers['x-razorpay-signature'];
    const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
    if (!signature || !secret) return res.status(400).json({ error: 'Webhook signature or secret missing.' });
    if (!verifyRazorpayWebhookSignature(req.rawBody, signature, secret)) {
      return res.status(400).json({ error: 'Invalid webhook signature.' });
    }
    const eventType = req.body?.event;
    const entity = req.body?.payload?.payment?.entity;
    const refundEntity = req.body?.payload?.refund?.entity;
    const eventId = req.headers['x-razorpay-event-id'] ||
      `${eventType || 'unknown'}:${entity?.id || refundEntity?.id || 'unknown'}:${req.body?.created_at || ''}`;
    if (!eventId) return res.status(400).json({ error: 'Webhook event ID missing.' });
    const processed = await ProcessedWebhookEvent.findOne({ eventId }).lean();
    if (processed) return res.json({ received: true, duplicate: true });

    if (entity?.order_id && eventType === 'payment.captured') {
      const registrationPayment = await Payment.findOne({ razorpayOrderId: entity.order_id });
      if (registrationPayment) {
        if (Number(entity.amount) !== registrationPayment.amountPaise || entity.currency !== registrationPayment.currency) {
          return res.status(400).json({ error: 'Captured payment amount or currency does not match the stored order.' });
        }
        await finalizeMatrimonyPayment(registrationPayment, entity.id, { webhook: true, eventId });
      } else {
        const eventPayment = await EventPayment.findOne({ razorpayOrderId: entity.order_id });
        if (eventPayment) {
          if (Number(entity.amount) !== eventPayment.amountPaise || entity.currency !== eventPayment.currency) {
            return res.status(400).json({ error: 'Captured event payment amount or currency does not match the stored order.' });
          }
          if (eventPayment.razorpayPaymentId && eventPayment.razorpayPaymentId !== entity.id) {
            return res.status(409).json({ error: 'Event order was completed with another payment.' });
          }
          eventPayment.paymentStatus = 'SUCCESS';
          eventPayment.razorpayPaymentId = entity.id;
          eventPayment.webhookVerified = true;
          eventPayment.webhookEventId = eventId;
          eventPayment.verifiedAt = eventPayment.verifiedAt || new Date();
          eventPayment.updatedAt = new Date();
          await eventPayment.save();
          await EventRegistration.updateOne(
            { registrationId: eventPayment.registrationId, registrationStatus: { $ne: 'REFUNDED' } },
            { $set: {
              paymentStatus: 'SUCCESS',
              paymentId: eventPayment.paymentId,
              registrationStatus: 'CONFIRMED',
              updatedAt: new Date(),
            }, $setOnInsert: { qrTokenReference: uuid() } }
          );
          await EventRegistration.updateOne(
            { registrationId: eventPayment.registrationId, qrTokenReference: null },
            { $set: { qrTokenReference: uuid() } }
          );
        }
      }
    } else if (entity?.order_id && eventType === 'payment.failed') {
      const failureReason = entity.error_description || 'Payment failed';
      await Payment.updateOne(
        { razorpayOrderId: entity.order_id, status: { $ne: 'SUCCESS' } },
        { $set: { status: 'FAILED', failureReason, webhookVerified: true, webhookEventId: eventId, updatedAt: new Date() } }
      );
      await EventPayment.updateOne(
        { razorpayOrderId: entity.order_id, paymentStatus: { $ne: 'SUCCESS' } },
        { $set: { paymentStatus: 'FAILED', failureReason, webhookVerified: true, webhookEventId: eventId, updatedAt: new Date() } }
      );
    } else if (refundEntity?.payment_id && eventType?.startsWith('refund.')) {
      const refundStatus = eventType === 'refund.processed'
        ? 'PROCESSED'
        : eventType === 'refund.failed' ? 'FAILED' : 'PENDING';
      const processedAt = eventType === 'refund.processed';
      const refundAmount = Number(refundEntity.amount) || null;
      const payment = await Payment.findOne({ razorpayPaymentId: refundEntity.payment_id });
      const eventPayment = await EventPayment.findOne({ razorpayPaymentId: refundEntity.payment_id });
      const refundFields = {
        refundStatus,
        refundAmount,
        refundReference: refundEntity.id,
        refundReason: refundEntity.notes?.reason || null,
        webhookVerified: true,
        webhookEventId: eventId,
        updatedAt: new Date(),
      };
      if (payment) {
        await Payment.updateOne(
          { _id: payment._id },
          { $set: {
            ...refundFields,
            ...(processedAt && refundAmount >= payment.amountPaise ? { status: 'REFUNDED' } : {}),
          } }
        );
      }
      if (eventPayment) {
        const isFullRefund = processedAt && refundAmount >= eventPayment.amountPaise;
        await EventPayment.updateOne(
          { _id: eventPayment._id },
          { $set: {
            ...refundFields,
            ...(isFullRefund ? { paymentStatus: 'REFUNDED' } : {}),
          } }
        );
        if (isFullRefund) {
        const registration = await EventRegistration.findOneAndUpdate(
          { registrationId: eventPayment.registrationId, registrationStatus: { $ne: 'REFUNDED' } },
          { $set: { paymentStatus: 'REFUNDED', registrationStatus: 'REFUNDED', updatedAt: new Date() } },
          { new: false }
        );
        if (registration) {
          await Event.updateOne(
            { eventId: registration.eventId },
            { $inc: { availableSeats: registration.seatsReserved } }
          );
        }
        }
      }
    }
    try {
      await ProcessedWebhookEvent.create({ eventId, eventType, processedAt: new Date() });
    } catch (err) {
      if (err.code !== 11000) throw err;
    }
    res.json({ received: true });
  } catch (err) { next(err); }
});

router.get('/notifications', ...auth, async (req, res, next) => {
  try {
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
    const items = await Notification.find({ uid: req.firebaseUid, deleted: false })
      .sort({ createdAt: -1 }).limit(limit).lean();
    res.json({ items });
  } catch (err) { next(err); }
});

router.patch('/notifications/:id/read', ...auth, async (req, res, next) => {
  try {
    const item = await Notification.findOneAndUpdate(
      { notificationId: req.params.id, uid: req.firebaseUid },
      { $set: { read: true, readAt: new Date() } },
      { new: true }
    );
    if (!item) return res.status(404).json({ error: 'Notification not found.' });
    res.json(item);
  } catch (err) { next(err); }
});

router.get('/admin/dashboard', ...auth, requireAdmin, async (req, res, next) => {
  try {
    const [users, profiles, pendingProfiles, events, payments, reports] = await Promise.all([
      User.countDocuments(),
      Profile.countDocuments(),
      Profile.countDocuments({ status: 'PENDING_APPROVAL' }),
      Event.countDocuments(),
      Payment.countDocuments({ status: 'SUCCESS' }),
      Report.countDocuments({ status: { $in: ['OPEN', 'UNDER_REVIEW'] } }),
    ]);
    res.json({
      users,
      profiles,
      pendingProfiles,
      events,
      payments,
      openReports: reports,
    });
  } catch (err) { next(err); }
});

router.get('/admin/members', ...auth, requireAdmin, async (req, res, next) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
    const query = {};
    if (req.query.status) {
      const validStatuses = ['DRAFT', 'PENDING_PAYMENT', 'PENDING_APPROVAL', 'APPROVED', 'REJECTED', 'SUSPENDED', 'DEACTIVATED'];
      if (!validStatuses.includes(req.query.status)) return res.status(400).json({ error: 'Invalid status filter.' });
      query.status = req.query.status;
    }
    const [items, total] = await Promise.all([
      Profile.find(query).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      Profile.countDocuments(query),
    ]);
    res.json({ items, page, limit, total });
  } catch (err) { next(err); }
});

router.get('/admin/events', ...auth, requireAdmin, async (req, res, next) => {
  try {
    const items = await Event.find().sort({ createdAt: -1 }).lean();
    res.json({ items });
  } catch (err) { next(err); }
});

router.get('/admin/reports', ...auth, requireAdmin, async (req, res, next) => {
  try {
    const items = await Report.find().sort({ createdAt: -1 }).lean();
    res.json({ items });
  } catch (err) { next(err); }
});

router.get('/admin/payments', ...auth, requireAdmin, async (req, res, next) => {
  try {
    const [matrimony, events] = await Promise.all([
      Payment.find().sort({ createdAt: -1 }).limit(100).lean(),
      EventPayment.find().sort({ createdAt: -1 }).limit(100).lean(),
    ]);
    res.json({ matrimony, events });
  } catch (err) { next(err); }
});

router.patch('/admin/profiles/:id/status', ...auth, requireAdmin, async (req, res, next) => {
  try {
    const { status, rejectionReason } = req.body;
    if (!['APPROVED', 'REJECTED', 'SUSPENDED', 'DEACTIVATED', 'PENDING_APPROVAL'].includes(status)) {
      return res.status(400).json({ error: 'Invalid profile status.' });
    }
    const profile = await Profile.findOneAndUpdate(
      { uid: req.params.id },
      { $set: {
        status,
        isDiscoverable: status === 'APPROVED',
        isVerified: status === 'APPROVED',
        verificationBadge: status === 'APPROVED' ? 'VERIFIED' : 'NONE',
        rejectionReason: status === 'REJECTED' ? String(rejectionReason || '') : null,
        approvedAt: status === 'APPROVED' ? new Date() : null,
        approvedBy: status === 'APPROVED' ? req.firebaseUid : null,
        updatedAt: new Date(),
      } },
      { new: true, runValidators: true }
    );
    if (!profile) return res.status(404).json({ error: 'Profile not found.' });
    await AuditLog.create({
      logId: uuid(),
      actorUid: req.firebaseUid,
      actorRole: 'ADMIN',
      action: `PROFILE_${status}`,
      targetCollection: 'profiles',
      targetId: profile.uid,
      metadata: { status, rejectionReason: rejectionReason || null },
    });
    res.json(profile);
  } catch (err) { next(err); }
});

module.exports = router;
