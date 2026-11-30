import mongoose, { Document, Schema } from 'mongoose';

export interface IPaymentWebhookEvent extends Document {
  eventId: string;
  eventType: string;
  payloadHash: string;
  status: 'PROCESSED' | 'IGNORED';
  processedAt: Date;
}

const paymentWebhookEventSchema = new Schema<IPaymentWebhookEvent>(
  {
    eventId: { type: String, required: true, unique: true, trim: true },
    eventType: { type: String, required: true, trim: true },
    payloadHash: { type: String, required: true },
    status: { type: String, enum: ['PROCESSED', 'IGNORED'], default: 'PROCESSED' },
    processedAt: { type: Date, default: Date.now },
  },
  {
    collection: 'paymentWebhookEvents',
    versionKey: false,
  },
);

export const PaymentWebhookEvent = mongoose.model<IPaymentWebhookEvent>(
  'PaymentWebhookEvent',
  paymentWebhookEventSchema,
);
