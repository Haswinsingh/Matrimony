import mongoose, { Document, Schema, Types } from 'mongoose';

export const TAMIL_RASIS = [
  'MESHA',
  'RISHABA',
  'MITHUNA',
  'KATAKA',
  'SIMHA',
  'KANNI',
  'THULA',
  'VRISCHIKA',
  'DHANUS',
  'MAKARA',
  'KUMBHA',
  'MEENA',
] as const;

export const TAMIL_NAKSHATRAS = [
  'ASHWINI',
  'BHARANI',
  'KRITHIKA',
  'ROHINI',
  'MRIGASHIRA',
  'THIRUVATHIRAI',
  'PUNARVASU',
  'POOSAM',
  'AYILYAM',
  'MAGAM',
  'POORAM',
  'UTHIRAM',
  'HASTHAM',
  'CHITHIRAI',
  'SWATHI',
  'VISAGAM',
  'ANUSHAM',
  'KETTAI',
  'MOOLAM',
  'POORADAM',
  'UTHIRADAM',
  'THIRUVONAM',
  'AVITTAM',
  'SATHAYAM',
  'POORATTATHI',
  'UTHIRATTATHI',
  'REVATHI',
] as const;

export const TAMIL_PLANETS = [
  'SURYAN',
  'CHANDRAN',
  'SEVVA',
  'BUDHAN',
  'GURU',
  'SUKRAN',
  'SANI',
  'RAHU',
  'KETU',
  'LAGNAM',
] as const;

export interface IPlanetaryPosition {
  planet: (typeof TAMIL_PLANETS)[number];
  rasi: (typeof TAMIL_RASIS)[number];
}

export interface IHoroscopeDetails extends Document {
  userId: Types.ObjectId;
  rasi: (typeof TAMIL_RASIS)[number];
  nakshatra: (typeof TAMIL_NAKSHATRAS)[number];
  lagnam?: string;
  dosham: 'NONE' | 'SEVVAI' | 'RAHU_KETU' | 'KALASARPA' | 'OTHER';
  birthDate: Date;
  birthTime: string;
  birthPlace: string;
  planetaryPositions: IPlanetaryPosition[];
  horoscopeDocumentUrl?: string;
  horoscopeDocumentPublicId?: string;
  isPublic: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const planetaryPositionSchema = new Schema<IPlanetaryPosition>(
  {
    planet: { type: String, enum: TAMIL_PLANETS, required: true },
    rasi: { type: String, enum: TAMIL_RASIS, required: true },
  },
  { _id: false },
);

const horoscopeDetailsSchema = new Schema<IHoroscopeDetails>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    rasi: {
      type: String,
      enum: TAMIL_RASIS,
      required: [true, 'Rasi is required'],
    },
    nakshatra: {
      type: String,
      enum: TAMIL_NAKSHATRAS,
      required: [true, 'Nakshatra is required'],
    },
    lagnam: { type: String, trim: true },
    dosham: {
      type: String,
      enum: ['NONE', 'SEVVAI', 'RAHU_KETU', 'KALASARPA', 'OTHER'],
      default: 'NONE',
    },
    birthDate: { type: Date, required: [true, 'Birth date is required'] },
    birthTime: {
      type: String,
      required: [true, 'Birth time is required'],
      trim: true,
    },
    birthPlace: {
      type: String,
      required: [true, 'Birth place is required'],
      trim: true,
    },
    planetaryPositions: {
      type: [planetaryPositionSchema],
      default: [],
    },
    horoscopeDocumentUrl: { type: String, trim: true },
    horoscopeDocumentPublicId: { type: String, trim: true },
    isPublic: { type: Boolean, default: false },
  },
  {
    timestamps: true,
    collection: 'horoscopeDetails',
  },
);

horoscopeDetailsSchema.index({ rasi: 1, nakshatra: 1, dosham: 1 });

export const HoroscopeDetails = mongoose.model<IHoroscopeDetails>(
  'HoroscopeDetails',
  horoscopeDetailsSchema,
);
