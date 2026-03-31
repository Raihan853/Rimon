import jwt from 'jsonwebtoken';
import connectDb from '../../../lib/db.js';
import ChatMessage from '../../../models/ChatMessage.js';
import User from '../../../models/User.js';

const JWT_SECRET = process.env.JWT_SECRET || 'admin-dashboard-secret';

const getTokenPayload = (req) => {
    const { authorization } = req.headers;

    if (!authorization || !authorization.startsWith('Bearer ')) {
        throw new Error('NO_TOKEN');
    }

    const token = authorization.split(' ')[1];
    return jwt.verify(token, JWT_SECRET);
};

const getCurrentUser = async(decoded) => {
    await connectDb();

    if (decoded.userId) {
        const byId = await User.findById(decoded.userId, 'name phoneNumber friends');
        if (byId) {
            return byId;
        }
    }

    if (decoded.phoneNumber) {
        return User.findOne({ phoneNumber: decoded.phoneNumber }, 'name phoneNumber friends');
    }

    return null;
};

const serializeMessages = (messages, ownId) => messages.map((item) => ({
    id: String(item._id),
    message: item.message,
    senderId: String(item.sender),
    receiverId: String(item.receiver),
    createdAt: item.createdAt,
    isOwnMessage: String(item.sender) === String(ownId),
}));

const emitChatMessage = (res, payload = {}) => {
    const io = res && res.socket && res.socket.server && res.socket.server.io;

    if (!io) {
        return;
    }

    const senderId = String(payload.senderId || '');
    const receiverId = String(payload.receiverId || '');

    if (senderId) {
        io.to(`user:${senderId}`).emit('chat:message', payload);
    }

    if (receiverId) {
        io.to(`user:${receiverId}`).emit('chat:message', payload);
    }
};

const chatHandler = async(req, res) => {
    if (!['GET', 'POST'].includes(req.method)) {
        res.setHeader('Allow', ['GET', 'POST']);
        return res.status(405).json({ message: 'Method not allowed' });
    }

    try {
        const decoded = getTokenPayload(req);

        if (decoded.role !== 'user') {
            return res.status(403).json({ message: 'Chat is available for user accounts only.' });
        }

        const currentUser = await getCurrentUser(decoded);

        if (!currentUser) {
            return res.status(404).json({ message: 'User account not found.' });
        }

        const friendId = String((req.method === 'GET' ? req.query.friendId : req.body && req.body.friendId) || '');

        if (!friendId) {
            return res.status(400).json({ message: 'Select a friend to open the chat.' });
        }

        const friendIds = Array.isArray(currentUser.friends) ? currentUser.friends.map((item) => String(item)) : [];

        if (!friendIds.includes(friendId)) {
            return res.status(403).json({ message: 'Only accepted friends can chat together.' });
        }

        if (req.method === 'POST') {
            const message = typeof(req.body && req.body.message) === 'string' ? req.body.message.trim() : '';

            if (!message) {
                return res.status(400).json({ message: 'Write a message before sending.' });
            }

            const savedMessage = await ChatMessage.create({
                sender: currentUser._id,
                receiver: friendId,
                message: message.slice(0, 500),
            });

            emitChatMessage(res, {
                id: String(savedMessage._id),
                senderId: String(currentUser._id),
                receiverId: String(friendId),
                senderName: currentUser.name || currentUser.phoneNumber || 'Friend',
                message: savedMessage.message,
                createdAt: savedMessage.createdAt,
            });
        }

        const messages = await ChatMessage.find({
                $or: [{
                        sender: currentUser._id,
                        receiver: friendId,
                    },
                    {
                        sender: friendId,
                        receiver: currentUser._id,
                    },
                ],
            })
            .sort({ createdAt: 1 })
            .limit(80)
            .lean();

        return res.status(200).json({
            messages: serializeMessages(messages, currentUser._id),
        });
    } catch (error) {
        console.error('Chat feature error:', error);

        if (error.message === 'NO_TOKEN' || error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
            return res.status(401).json({ message: 'Invalid or expired token' });
        }

        return res.status(500).json({ message: 'Unable to load chat right now.' });
    }
};

export default chatHandler;