'use strict';

const { admin } = require('../config/firebaseAdmin');
const User = require('../models/User');
const Conversation = require('../models/Conversation');
const ContactRequest = require('../models/ContactRequest');
const Message = require('../models/Message');
const Presence = require('../models/Presence');

function acknowledge(callback, response) {
  if (typeof callback === 'function') callback(response);
}

async function authenticateSocket(socket, next) {
  try {
    const token = socket.handshake.auth?.token;
    if (typeof token !== 'string' || !token) {
      return next(new Error('Authentication required.'));
    }
    const decoded = await admin.auth().verifyIdToken(token);
    const user = await User.findOne({ uid: decoded.uid, accountStatus: 'ACTIVE' }).lean();
    if (!user) return next(new Error('Active account required.'));
    socket.data.uid = user.uid;
    return next();
  } catch (_err) {
    return next(new Error('Invalid or expired authentication token.'));
  }
}

async function emitUnreadCount(io, uid) {
  if (!io) return;
  const count = await Message.countDocuments({
    recipientUid: uid,
    deliveryStatus: { $ne: 'READ' },
    deletedForAll: false,
  });
  io.to(`user:${uid}`).emit('unread:count', { count });
}

async function authorizeConversation(uid, conversationId) {
  const conversation = await Conversation.findOne({
    conversationId,
    participantUids: uid,
    conversationStatus: 'ACTIVE',
  }).lean();
  if (!conversation) return null;
  const request = await ContactRequest.findOne({
    requestId: conversation.contactRequestId,
    status: 'ACCEPTED',
  }).lean();
  return request ? conversation : null;
}

function configureRealtime(io) {
  io.use(authenticateSocket);

  io.on('connection', async (socket) => {
    const uid = socket.data.uid;
    try {
      socket.join(`user:${uid}`);
      await Presence.findOneAndUpdate(
        { uid },
        { $set: { online: true, lastSeenAt: new Date(), updatedAt: new Date() } },
        { upsert: true }
      );
      await emitUnreadCount(io, uid);
    } catch (err) {
      console.error('Failed to initialize member socket:', err.message);
      socket.disconnect(true);
      return;
    }

    socket.on('conversation:join', async (payload, callback) => {
      try {
        const conversationId = typeof payload?.conversationId === 'string'
          ? payload.conversationId
          : '';
        const conversation = await authorizeConversation(uid, conversationId);
        if (!conversation) return acknowledge(callback, { ok: false, error: 'Conversation access denied.' });
        const room = `conversation:${conversationId}`;
        await socket.join(room);

        const pending = await Message.find({
          conversationId,
          recipientUid: uid,
          deliveryStatus: 'SENT',
          deletedForAll: false,
        }).select('messageId senderUid').lean();
        if (pending.length) {
          await Message.updateMany(
            { _id: { $in: pending.map(message => message._id) } },
            { $set: { deliveryStatus: 'DELIVERED', deliveredAt: new Date() } }
          );
          for (const message of pending) {
            io.to(`user:${message.senderUid}`).emit('message:receipt', {
              messageId: message.messageId,
              conversationId,
              status: 'DELIVERED',
            });
          }
        }
        await emitUnreadCount(io, uid);
        return acknowledge(callback, { ok: true, conversationId });
      } catch (_err) {
        return acknowledge(callback, { ok: false, error: 'Unable to join conversation.' });
      }
    });

    socket.on('conversation:leave', (payload) => {
      if (typeof payload?.conversationId === 'string') {
        socket.leave(`conversation:${payload.conversationId}`);
      }
    });

    socket.on('message:delivered', async (payload, callback) => {
      try {
        const message = await Message.findOneAndUpdate(
          {
            messageId: payload?.messageId,
            recipientUid: uid,
            deliveryStatus: 'SENT',
          },
          { $set: { deliveryStatus: 'DELIVERED', deliveredAt: new Date() } },
          { new: true }
        ).select('messageId conversationId senderUid');
        if (!message) return acknowledge(callback, { ok: false });
        io.to(`user:${message.senderUid}`).emit('message:receipt', {
          messageId: message.messageId,
          conversationId: message.conversationId,
          status: 'DELIVERED',
        });
        return acknowledge(callback, { ok: true });
      } catch (_err) {
        return acknowledge(callback, { ok: false });
      }
    });

    socket.on('message:read', async (payload, callback) => {
      try {
        const message = await Message.findOneAndUpdate(
          { messageId: payload?.messageId, recipientUid: uid, deliveryStatus: { $ne: 'READ' } },
          { $set: { deliveryStatus: 'READ', readAt: new Date(), deliveredAt: new Date() } },
          { new: true }
        ).select('messageId conversationId senderUid');
        if (!message) return acknowledge(callback, { ok: false });
        io.to(`user:${message.senderUid}`).emit('message:receipt', {
          messageId: message.messageId,
          conversationId: message.conversationId,
          status: 'READ',
        });
        await emitUnreadCount(io, uid);
        return acknowledge(callback, { ok: true });
      } catch (_err) {
        return acknowledge(callback, { ok: false });
      }
    });

    socket.on('disconnect', async () => {
      try {
        const remainingSockets = await io.in(`user:${uid}`).fetchSockets();
        if (remainingSockets.length === 0) {
          await Presence.updateOne(
            { uid },
            { $set: { online: false, lastSeenAt: new Date(), updatedAt: new Date() } }
          );
        }
      } catch (err) {
        console.error('Failed to update member presence:', err.message);
      }
    });
  });
}

module.exports = { configureRealtime, authorizeConversation, emitUnreadCount };
