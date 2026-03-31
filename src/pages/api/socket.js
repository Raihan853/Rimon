import jwt from 'jsonwebtoken';
import { Server } from 'socket.io';

const JWT_SECRET = process.env.JWT_SECRET || 'admin-dashboard-secret';

const getSocketToken = (socket) => {
    const authToken = socket && socket.handshake && socket.handshake.auth && socket.handshake.auth.token;
    const headerValue = socket && socket.handshake && socket.handshake.headers && socket.handshake.headers.authorization;

    if (authToken) {
        return authToken;
    }

    if (typeof headerValue === 'string' && headerValue.startsWith('Bearer ')) {
        return headerValue.slice(7);
    }

    return '';
};

const socketHandler = (req, res) => {
    if (res.socket.server.io) {
        return res.status(200).json({ ok: true, message: 'Socket server already running.' });
    }

    const io = new Server(res.socket.server, {
        path: '/api/socket_io',
        addTrailingSlash: false,
    });

    io.use((socket, next) => {
        try {
            const token = getSocketToken(socket);

            if (!token) {
                return next(new Error('Unauthorized'));
            }

            const decoded = jwt.verify(token, JWT_SECRET);
            socket.data.user = decoded;
            return next();
        } catch (error) {
            return next(new Error('Unauthorized'));
        }
    });

    io.on('connection', (socket) => {
        const currentUser = socket.data.user || {};

        if (currentUser.role === 'user' && currentUser.userId) {
            socket.join(`user:${currentUser.userId}`);
        }

        if (currentUser.role === 'admin') {
            socket.join('role:admin');
        }

        socket.on('chat:join', (payload = {}) => {
            const friendId = String((payload && payload.friendId) || payload || '');

            if (currentUser.role !== 'user' || !currentUser.userId || !friendId) {
                return;
            }

            const roomName = ['chat', String(currentUser.userId), friendId].sort().join(':');
            socket.join(roomName);
        });
    });

    res.socket.server.io = io;
    return res.status(200).json({ ok: true, message: 'Socket server started.' });
};

export const config = {
    api: {
        bodyParser: false,
    },
};

export default socketHandler;