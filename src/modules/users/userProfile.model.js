import mongoose from 'mongoose';

/**
 * userProfile.model.js
 *
 * Stores user-owned profile data that has NO home anywhere in the
 * existing schema: avatar, theme, language, timezone, and notification
 * settings. Explicitly separate from src/modules/auth/user.model.js
 * (the Auth-owned identity/credential record) — see the architecture
 * note in users.types.js and the file-level explanation accompanying
 * this file for the full reasoning.
 *
 * Related to User via a one-to-one `userId` reference, never embedded —
 * this module does not own, and this sprint does not touch, the User
 * document itself.
 */

const notificationSettingsSchema = new mongoose.Schema(
  {
    email: { type: Boolean, default: true },
    sms: { type: Boolean, default: false },
    push: { type: Boolean, default: false },
  },
  { _id: false }, // a value object embedded in UserProfile, not its own addressable sub-document
);

const userProfileSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true, // enforces the one-to-one relationship at the database level
    },
    avatarUrl: {
      type: String,
      default: null,
    },
    // Cloudinary's public_id — required to later replace/delete an
    // uploaded image cleanly. Included now (Future Scalability, see
    // file-level explanation) even though no upload feature exists yet
    // this sprint, to avoid a migration purely to backfill this later.
    avatarPublicId: {
      type: String,
      default: null,
    },
    theme: {
      type: String,
      enum: ['light', 'dark', 'system'],
      default: 'system',
    },
    language: {
      type: String,
      default: 'en',
      trim: true,
      lowercase: true, // ISO 639-1 style codes ("en", "fr") stored consistently
    },
    timezone: {
      type: String,
      default: 'UTC',
      trim: true, // IANA timezone identifiers, e.g. "America/New_York"
    },
    notificationSettings: {
      type: notificationSettingsSchema,
      default: () => ({}),
    },
  },
  {
    timestamps: true,
  },
);

// NOTE: `unique: true` on the userId field above already creates the
// necessary unique index — no additional explicit `.index()` call here.
// A duplicate index was a real bug caught and fixed on user.model.js in
// Sprint 2 (see the authentication retrospective); not repeating it.

export const UserProfile = mongoose.model('UserProfile', userProfileSchema);

export default UserProfile;
