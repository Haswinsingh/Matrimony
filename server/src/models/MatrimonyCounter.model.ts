import mongoose, { Document, Schema } from 'mongoose';

export interface IMatrimonyCounter extends Document<string> {
  _id: string;
  seq: number;
}

const matrimonyCounterSchema = new Schema<IMatrimonyCounter>(
  {
    _id: { type: String, required: true },
    seq: { type: Number, required: true, default: 0 },
  },
  {
    collection: 'matrimonyCounters',
    versionKey: false,
  },
);

export const MatrimonyCounter = mongoose.model<IMatrimonyCounter>(
  'MatrimonyCounter',
  matrimonyCounterSchema,
);

/**
 * Atomically generates a unique, concurrency-safe Matrimony ID (e.g., TM202600001).
 */
export async function generateMatrimonyId(year = new Date().getFullYear()): Promise<string> {
  const key = `TM${year}`;
  const counter = await MatrimonyCounter.findOneAndUpdate(
    { _id: key },
    { $inc: { seq: 1 } },
    { new: true, upsert: true, setDefaultsOnInsert: true },
  );

  const paddedSeq = String(counter.seq).padStart(5, '0');
  return `${key}${paddedSeq}`;
}
