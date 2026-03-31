import jwt from 'jsonwebtoken';
import connectDb from '../../../lib/db.js';
import ChatMessage from '../../../models/ChatMessage.js';
import User from '../../../models/User.js';

const JWT_SECRET = process.env.JWT_SECRET || 'admin-dashboard-secret';

const formatUser = (user) => ({
    id: String(user._id),
    name: user.name,
    phoneNumber: user.phoneNumber,
    location: user.location,
    bloodGroup: user.bloodGroup,
    presentLocation: user.presentLocation,
    occupation: user.occupation,
});

const getTokenPayload = (req) => {
    const { authorization } = req.headers;

    if (!authorization || !authorization.startsWith('Bearer ')) {
        throw new Error('NO_TOKEN');
    }

    const token = authorization.split(' ')[1];
    return jwt.verify(token, JWT_SECRET);
};

const findCurrentUser = async(decoded) => {
    if (decoded.userId) {
        const userById = await User.findById(decoded.userId, '-password').lean();

        if (userById) {
            return userById;
        }
    }

    if (decoded.phoneNumber) {
        return User.findOne({ phoneNumber: decoded.phoneNumber }, '-password').lean();
    }

    return null;
};

const dataHandler = async(req, res) => {
    if (!['GET', 'DELETE'].includes(req.method)) {
        res.setHeader('Allow', ['GET', 'DELETE']);
        return res.status(405).json({ message: 'Method not allowed' });
    }

    try {
        const decoded = getTokenPayload(req);

        if (req.method === 'DELETE') {
            if (decoded.role !== 'admin') {
                return res.status(403).json({ message: 'Only admin can delete members' });
            }

            await connectDb();
            const { userId } = req.body || {};

            if (!userId) {
                return res.status(400).json({ message: 'User ID is required' });
            }

            const deletedUser = await User.findByIdAndDelete(userId);

            if (!deletedUser) {
                return res.status(404).json({ message: 'Member not found' });
            }

            await Promise.all([
                User.updateMany({}, {
                    $pull: {
                        friends: deletedUser._id,
                        friendRequests: { from: deletedUser._id },
                    },
                }),
                ChatMessage.deleteMany({
                    $or: [{ sender: deletedUser._id }, { receiver: deletedUser._id }],
                }),
            ]);

            const savedUsers = await User.find({}, '-password').lean();

            return res.status(200).json({
                message: 'Member deleted successfully.',
                users: savedUsers.map(formatUser),
            });
        }

        await connectDb();

        if (decoded.role === 'admin') {
            const savedUsers = await User.find({}, '-password').sort({ name: 1 }).lean();
            const formattedUsers = savedUsers.map(formatUser);

            return res.status(200).json({
                role: 'admin',
                viewer: {
                    username: decoded.username || 'admin',
                },
                users: formattedUsers,
                count: formattedUsers.length,
                message: formattedUsers.length ? 'Showing all saved user details.' : 'No user data found yet.',
            });
        }

        if (decoded.role === 'user') {
            const savedUser = await findCurrentUser(decoded);

            if (!savedUser) {
                return res.status(404).json({ message: 'User details not found for this login' });
            }

            const formattedUser = formatUser(savedUser);

            return res.status(200).json({
                role: 'user',
                viewer: {
                    id: formattedUser.id,
                    name: savedUser.name,
                    phoneNumber: savedUser.phoneNumber,
                    location: savedUser.location,
                    bloodGroup: savedUser.bloodGroup,
                    presentLocation: savedUser.presentLocation,
                    occupation: savedUser.occupation,
                },
                user: formattedUser,
                users: [formattedUser],
                count: 1,
                message: 'Showing only your saved details.',
            });
        }

        return res.status(403).json({ message: 'Access denied' });
    } catch (error) {
        console.error('User data error:', error);

        if (error.message === 'NO_TOKEN' || error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
            return res.status(401).json({ message: 'Invalid or expired token' });
        }

        return res.status(500).json({ message: 'Unable to load dashboard data right now' });
    }
};

export default dataHandler;