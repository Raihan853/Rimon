// models/User.js
import mongoose from 'mongoose';

const FriendRequestSchema = new mongoose.Schema({
    from: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
    },
    createdAt: {
        type: Date,
        default: Date.now,
    },
}, {
    _id: false,
});

const UserSchema = new mongoose.Schema({
    name: { type: String, required: true },
    phoneNumber: { type: String, required: true, unique: true },
    location: { type: String, required: true },
    bloodGroup: { type: String, required: true },
    presentLocation: { type: String, required: true },
    occupation: { type: String, required: true },
    password: { type: String, required: true },
    friends: {
        type: [{
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
        }],
        default: [],
    },
    friendRequests: {
        type: [FriendRequestSchema],
        default: [],
    },
});

export default mongoose.models.User || mongoose.model('User', UserSchema);