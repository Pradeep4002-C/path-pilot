import mongoose from "mongoose";

const UserSchema = mongoose.Schema(
  {
    email: {
      type: String,
      required: true,
      unique: true,
    },
    fullName: {
      type: String,
      required: true,
    },
    password: {
      type: String,
      required: true,
      minlength: 6,
    },
    profilePic: {
      type: String,
      default: "",
    },
    hostedWritingAccess: { type: String, enum: ["approved", "revoked"] },
    ageBand: { type: String, enum: ["adult", "teen"] },
    acceptedPolicyVersion: String,
    acceptedPolicyAt: Date,
    accessSuspendedAt: Date,
  },
  { timestamps: true }
);

// ✅ Check if model exists before creating
const User = mongoose.models.User || mongoose.model("User", UserSchema);

export default User;
