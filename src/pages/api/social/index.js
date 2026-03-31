import jwt from 'jsonwebtoken';
import connectDb from '../../../lib/db.js';
import User from '../../../models/User.js';

const JWT_SECRET = process.env.JWT_SECRET || 'admin-dashboard-secret';

const formatUser = (user = {}) => ({
    id: String(user._id || user.id || ''),
    name: user.name || '',
    phoneNumber: user.phoneNumber || '',
    location: user.location || '',
    bloodGroup: user.bloodGroup || '',
    presentLocation: user.presentLocation || '',
    occupation: user.occupation || '',
    suggestionReason: user.suggestionReason || '',
});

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
        const byId = await User.findById(decoded.userId);
        if (byId) {
            return byId;
        }
    }

    if (decoded.phoneNumber) {
        return User.findOne({ phoneNumber: decoded.phoneNumber });
    }

    return null;
};

const emitSocialUpdate = (res, userIds = [], message = '') => {
    const io = res && res.socket && res.socket.server && res.socket.server.io;

    if (!io) {
        return;
    }

    Array.from(new Set(userIds.map((value) => String(value || '')).filter(Boolean))).forEach((userId) => {
        io.to(`user:${userId}`).emit('social:update', {
            message,
            updatedAt: new Date().toISOString(),
        });
    });
};

const normalizeText = (value = '') => String(value).trim().toLowerCase();
const escapeRegExp = (value = '') => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const getSearchScore = (candidate = {}, searchTerm = '') => {
    const query = normalizeText(searchTerm);

    if (!query) {
        return 0;
    }

    const searchableFields = [
        candidate.name,
        candidate.phoneNumber,
        candidate.location,
        candidate.presentLocation,
        candidate.occupation,
    ].map((value) => normalizeText(value)).filter(Boolean);

    return searchableFields.reduce((bestScore, field) => {
        if (field === query) {
            return Math.max(bestScore, 120);
        }

        if (field.startsWith(query)) {
            return Math.max(bestScore, 90);
        }

        if (field.split(/\s+/).some((part) => part.startsWith(query))) {
            return Math.max(bestScore, 75);
        }

        if (field.includes(query)) {
            return Math.max(bestScore, 60);
        }

        return bestScore;
    }, 0);
};

const getSuggestionMeta = (currentUser = {}, candidate = {}) => {
    const reasons = [];
    let suggestionScore = 0;

    const currentPresent = normalizeText(currentUser.presentLocation);
    const currentHome = normalizeText(currentUser.location);
    const currentBloodGroup = normalizeText(currentUser.bloodGroup);
    const currentOccupation = normalizeText(currentUser.occupation);
    const candidatePresent = normalizeText(candidate.presentLocation);
    const candidateHome = normalizeText(candidate.location);
    const candidateBloodGroup = normalizeText(candidate.bloodGroup);
    const candidateOccupation = normalizeText(candidate.occupation);

    if (currentPresent && (candidatePresent === currentPresent || candidateHome === currentPresent)) {
        reasons.push(`same area: ${candidate.presentLocation || candidate.location}`);
        suggestionScore += 4;
    } else if (currentHome && (candidateHome === currentHome || candidatePresent === currentHome)) {
        reasons.push(`same hometown: ${candidate.location || candidate.presentLocation}`);
        suggestionScore += 3;
    }

    if (currentBloodGroup && candidateBloodGroup && currentBloodGroup === candidateBloodGroup) {
        reasons.push(`same blood group: ${candidate.bloodGroup}`);
        suggestionScore += 3;
    }

    if (currentOccupation && candidateOccupation && currentOccupation === candidateOccupation) {
        reasons.push(`same occupation: ${candidate.occupation}`);
        suggestionScore += 2;
    }

    if (!reasons.length) {
        reasons.push(candidate.presentLocation || candidate.location ? `member near ${candidate.presentLocation || candidate.location}` : 'recommended for your batch');
        suggestionScore += 1;
    }

    return {
        suggestionScore,
        suggestionReason: `Suggested because of ${reasons.slice(0, 2).join(' • ')}`,
    };
};

const buildSocialPayload = async(userId, searchTerm = '') => {
    const currentUser = await User.findById(userId)
        .populate('friends', 'name phoneNumber location bloodGroup presentLocation occupation')
        .populate('friendRequests.from', 'name phoneNumber location bloodGroup presentLocation occupation')
        .lean();

    if (!currentUser) {
        return null;
    }

    const normalizedSearchTerm = normalizeText(searchTerm);
    const friends = Array.isArray(currentUser.friends) ? currentUser.friends.map(formatUser) : [];
    const friendIds = friends.map((friend) => String(friend.id));

    const friendRequests = Array.isArray(currentUser.friendRequests) ?
        currentUser.friendRequests
        .filter((request) => request && request.from)
        .map((request) => ({
            ...formatUser(request.from),
            createdAt: request.createdAt || null,
        })) : [];

    const sentRequestUsers = await User.find({ 'friendRequests.from': currentUser._id }, 'name phoneNumber location bloodGroup presentLocation occupation')
        .sort({ name: 1 })
        .lean();

    const sentRequests = sentRequestUsers.map(formatUser);
    const incomingRequestIds = friendRequests.map((request) => String(request.id));
    const excludedIds = Array.from(new Set([String(currentUser._id), ...friendIds, ...sentRequests.map((user) => user.id), ...incomingRequestIds]));
    const discoverQuery = {
        _id: { $nin: excludedIds },
    };

    if (normalizedSearchTerm) {
        const searchRegex = new RegExp(escapeRegExp(normalizedSearchTerm), 'i');
        discoverQuery.$or = [
            { name: searchRegex },
            { phoneNumber: searchRegex },
            { location: searchRegex },
            { presentLocation: searchRegex },
            { occupation: searchRegex },
        ];
    }

    const discoverCandidates = await User.find(discoverQuery, 'name phoneNumber location bloodGroup presentLocation occupation')
        .lean();

    const discover = discoverCandidates
        .map((candidate) => {
            const { suggestionScore, suggestionReason } = getSuggestionMeta(currentUser, candidate);
            const searchScore = getSearchScore(candidate, normalizedSearchTerm);

            return {
                ...formatUser(candidate),
                suggestionReason,
                suggestionScore,
                searchScore,
            };
        })
        .filter((candidate) => !normalizedSearchTerm || candidate.searchScore > 0)
        .sort((left, right) => {
            if (normalizedSearchTerm && right.searchScore !== left.searchScore) {
                return right.searchScore - left.searchScore;
            }

            if (right.suggestionScore !== left.suggestionScore) {
                return right.suggestionScore - left.suggestionScore;
            }

            return (left.name || left.phoneNumber || '').localeCompare(right.name || right.phoneNumber || '');
        })
        .slice(0, normalizedSearchTerm ? 20 : 8)
        .map(({ suggestionScore, searchScore, ...candidate }) => candidate);

    return {
        friends,
        friendRequests,
        sentRequests,
        discover,
        socialSummary: {
            friendCount: friends.length,
            pendingCount: friendRequests.length,
        },
    };
};

const socialHandler = async(req, res) => {
    if (!['GET', 'POST'].includes(req.method)) {
        res.setHeader('Allow', ['GET', 'POST']);
        return res.status(405).json({ message: 'Method not allowed' });
    }

    try {
        const decoded = getTokenPayload(req);

        if (decoded.role !== 'user') {
            return res.status(403).json({ message: 'Friend requests are available for user accounts only.' });
        }

        const currentUser = await getCurrentUser(decoded);

        if (!currentUser) {
            return res.status(404).json({ message: 'User account not found.' });
        }

        if (req.method === 'GET') {
            const searchTerm = Array.isArray(req.query.q) ? req.query.q.join(' ') : (typeof req.query.q === 'string' ? req.query.q : '');
            const payload = await buildSocialPayload(currentUser._id, searchTerm);
            return res.status(200).json(payload || {
                friends: [],
                friendRequests: [],
                sentRequests: [],
                discover: [],
                socialSummary: {
                    friendCount: 0,
                    pendingCount: 0,
                },
            });
        }

        const { action, targetUserId } = req.body || {};
        const ownId = String(currentUser._id);
        const targetId = String(targetUserId || '');

        if (!targetId) {
            return res.status(400).json({ message: 'Select a member first.' });
        }

        if (targetId === ownId) {
            return res.status(400).json({ message: 'You cannot perform this action on your own account.' });
        }

        const targetUser = await User.findById(targetId);

        if (!targetUser) {
            return res.status(404).json({ message: 'Selected member was not found.' });
        }

        const currentFriendIds = Array.isArray(currentUser.friends) ? currentUser.friends.map((item) => String(item)) : [];
        const targetFriendIds = Array.isArray(targetUser.friends) ? targetUser.friends.map((item) => String(item)) : [];
        const currentRequests = Array.isArray(currentUser.friendRequests) ? currentUser.friendRequests : [];
        const targetRequests = Array.isArray(targetUser.friendRequests) ? targetUser.friendRequests : [];

        if (action === 'send-request') {
            const alreadyFriends = currentFriendIds.includes(targetId) || targetFriendIds.includes(ownId);
            const alreadySent = targetRequests.some((request) => String(request.from) === ownId);
            const alreadyReceived = currentRequests.some((request) => String(request.from) === targetId);

            if (alreadyFriends) {
                return res.status(400).json({ message: 'You are already friends with this member.' });
            }

            if (alreadySent) {
                return res.status(400).json({ message: 'Friend request already sent.' });
            }

            if (alreadyReceived) {
                return res.status(400).json({ message: 'This member already sent you a request. Please accept it from your inbox.' });
            }

            if (!Array.isArray(targetUser.friendRequests)) {
                targetUser.friendRequests = [];
            }

            targetUser.friendRequests.push({
                from: currentUser._id,
                createdAt: new Date(),
            });
            await targetUser.save();

            const successMessage = `Friend request sent to ${targetUser.name || targetUser.phoneNumber}.`;
            emitSocialUpdate(res, [ownId, targetId], successMessage);

            const payload = await buildSocialPayload(currentUser._id);
            return res.status(200).json({
                ...payload,
                message: successMessage,
            });
        }

        if (action === 'accept-request') {
            const hasRequest = currentRequests.some((request) => String(request.from) === targetId);

            if (!hasRequest) {
                return res.status(400).json({ message: 'That request is no longer pending.' });
            }

            currentUser.friendRequests = currentRequests.filter((request) => String(request.from) !== targetId);
            if (!Array.isArray(currentUser.friends)) {
                currentUser.friends = [];
            }
            if (!Array.isArray(targetUser.friends)) {
                targetUser.friends = [];
            }

            if (!currentFriendIds.includes(targetId)) {
                currentUser.friends.push(targetUser._id);
            }

            if (!targetFriendIds.includes(ownId)) {
                targetUser.friends.push(currentUser._id);
            }

            await Promise.all([currentUser.save(), targetUser.save()]);

            const successMessage = `You are now connected with ${targetUser.name || targetUser.phoneNumber}.`;
            emitSocialUpdate(res, [ownId, targetId], successMessage);

            const payload = await buildSocialPayload(currentUser._id);
            return res.status(200).json({
                ...payload,
                message: successMessage,
            });
        }

        if (action === 'decline-request') {
            const nextRequests = currentRequests.filter((request) => String(request.from) !== targetId);

            if (nextRequests.length === currentRequests.length) {
                return res.status(400).json({ message: 'That request is no longer pending.' });
            }

            currentUser.friendRequests = nextRequests;
            await currentUser.save();

            emitSocialUpdate(res, [ownId, targetId], 'Friend request declined.');

            const payload = await buildSocialPayload(currentUser._id);
            return res.status(200).json({
                ...payload,
                message: 'Friend request declined.',
            });
        }

        return res.status(400).json({ message: 'Unsupported social action.' });
    } catch (error) {
        console.error('Social feature error:', error);

        if (error.message === 'NO_TOKEN' || error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
            return res.status(401).json({ message: 'Invalid or expired token' });
        }

        return res.status(500).json({ message: 'Unable to load the friend request system right now.' });
    }
};

export default socialHandler;