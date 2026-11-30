/**
 * MongoDB connection – Mongoose with connection caching.
 * Reads MONGODB_URI from the server environment.
 * Fails fast if the URI is absent.
 * Caches the connection in global scope for serverless reuse.
 */
'use strict';

const mongoose = require('mongoose');

let cached = global._mongoCache;
if (!cached) {
  cached = global._mongoCache = { conn: null, promise: null };
}

/**
 * Returns a connected Mongoose instance.
 * Safe to call on every request; reuses the existing connection when available.
 */
async function connectToDatabase() {
  if (cached.conn && mongoose.connection.readyState === 1) return cached.conn;
  if (mongoose.connection.readyState === 0 || mongoose.connection.readyState === 3) {
    cached.conn = null;
    cached.promise = null;
  }

  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error(
      'MONGODB_URI environment variable is not set. ' +
      'Add it to backend/.env before starting the server.'
    );
  }

  if (!cached.promise) {
    cached.promise = mongoose
      .connect(uri, {
        maxPoolSize: 20,
        serverSelectionTimeoutMS: 5_000,
        socketTimeoutMS: 45_000,
      })
      .then(() => mongoose)
      .catch((err) => {
        cached.promise = null;
        throw err;
      });
  }

  cached.conn = await cached.promise;
  return cached.conn;
}

/**
 * Returns a simple health object based on the current Mongoose connection state.
 * State 1 = connected; any other state = not connected.
 */
async function getDatabaseHealth() {
  const state = mongoose.connection.readyState;
  const labels = { 0: 'disconnected', 1: 'connected', 2: 'connecting', 3: 'disconnecting' };
  if (state !== 1) {
    return { status: 'degraded', readyState: labels[state] ?? 'unknown' };
  }
  try {
    await mongoose.connection.db.admin().ping();
    return { status: 'ok', readyState: 'connected' };
  } catch (_err) {
    return { status: 'degraded', readyState: 'connected' };
  }
}

module.exports = { connectToDatabase, getDatabaseHealth };
