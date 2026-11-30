/**
 * Razorpay client – single shared instance.
 * Reads credentials from the environment; never exposed to the frontend.
 */
'use strict';

const Razorpay = require('razorpay');

let _instance = null;

function getRazorpayInstance() {
  if (_instance) return _instance;

  const keyId     = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;

  if (!keyId || !keySecret) {
    throw new Error(
      'RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET must be set in the environment.'
    );
  }

  _instance = new Razorpay({ key_id: keyId, key_secret: keySecret });
  return _instance;
}

module.exports = { getRazorpayInstance };
