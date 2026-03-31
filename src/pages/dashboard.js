// pages/dashboard.js
import axios from 'axios';
import { useRouter } from 'next/router';
import { createElement as h, useCallback, useEffect, useRef, useState } from 'react';

const normalizeUserRecord = (record = {}) => ({
    id: String(record.id || record._id || record.phoneNumber || record.phone || 'user-record'),
    name: record.name || record.username || '',
    phoneNumber: record.phoneNumber || record.phone || '',
    location: record.location || record.address || '',
    bloodGroup: record.bloodGroup || record.blood || '',
    presentLocation: record.presentLocation || record.currentLocation || '',
    occupation: record.occupation || record.job || '',
});

const normalizeUsers = (payload) => {
    if (Array.isArray(payload)) {
        return payload.map(normalizeUserRecord);
    }

    if (Array.isArray(payload && payload.users)) {
        return payload.users.map(normalizeUserRecord);
    }

    if (Array.isArray(payload && payload.data)) {
        return payload.data.map(normalizeUserRecord);
    }

    if (payload && payload.user) {
        return [normalizeUserRecord(payload.user)];
    }

    if (payload && payload.data && typeof payload.data === 'object') {
        return [normalizeUserRecord(payload.data)];
    }

    if (payload && payload.role === 'user' && payload.viewer) {
        return [normalizeUserRecord(payload.viewer)];
    }

    return [];
};

const getViewerFromPayload = (payload, nextRole, normalizedUsers) => {
    if (payload && payload.viewer) {
        return payload.viewer;
    }

    if (nextRole === 'admin') {
        return { username: 'admin' };
    }

    return normalizedUsers[0] || null;
};

const displayValue = (value) => value || 'N/A';

const normalizeSocialUser = (record = {}) => ({
    id: String(record.id || record._id || record.phoneNumber || ''),
    name: record.name || '',
    phoneNumber: record.phoneNumber || '',
    location: record.location || '',
    bloodGroup: record.bloodGroup || '',
    presentLocation: record.presentLocation || '',
    occupation: record.occupation || '',
    createdAt: record.createdAt || '',
    suggestionReason: record.suggestionReason || '',
});

const normalizeSocialPayload = (payload = {}) => ({
    friends: Array.isArray(payload.friends) ? payload.friends.map(normalizeSocialUser) : [],
    friendRequests: Array.isArray(payload.friendRequests) ? payload.friendRequests.map(normalizeSocialUser) : [],
    sentRequests: Array.isArray(payload.sentRequests) ? payload.sentRequests.map(normalizeSocialUser) : [],
    discover: Array.isArray(payload.discover) ? payload.discover.map(normalizeSocialUser) : [],
    socialSummary: {
        friendCount: payload && payload.socialSummary && typeof payload.socialSummary.friendCount === 'number' ? payload.socialSummary.friendCount : 0,
        pendingCount: payload && payload.socialSummary && typeof payload.socialSummary.pendingCount === 'number' ? payload.socialSummary.pendingCount : 0,
    },
});

const normalizeChatMessages = (messages) => Array.isArray(messages) ?
    messages.map((item) => ({
        id: String(item.id || item._id || `${item.senderId || 'message'}-${item.createdAt || ''}`),
        message: item.message || '',
        createdAt: item.createdAt || '',
        isOwnMessage: Boolean(item.isOwnMessage),
    })) : [];

const formatChatTime = (value) => {
    if (!value) {
        return '';
    }

    const dateValue = new Date(value);
    return Number.isNaN(dateValue.getTime()) ? '' : dateValue.toLocaleString();
};

const emptySocialState = {
    friends: [],
    friendRequests: [],
    sentRequests: [],
    discover: [],
    chatMessages: [],
    socialSummary: {
        friendCount: 0,
        pendingCount: 0,
    },
};

export default function Dashboard() {
    const [dashboardData, setDashboardData] = useState(null);
    const [error, setError] = useState('');
    const [isLoading, setIsLoading] = useState(true);
    const [deletingUserId, setDeletingUserId] = useState('');
    const [socialState, setSocialState] = useState(emptySocialState);
    const [socialError, setSocialError] = useState('');
    const [socialNotice, setSocialNotice] = useState('');
    const [isSocialLoading, setIsSocialLoading] = useState(false);
    const [requestActionUserId, setRequestActionUserId] = useState('');
    const [selectedFriend, setSelectedFriend] = useState(null);
    const [chatInput, setChatInput] = useState('');
    const [memberSearch, setMemberSearch] = useState('');
    const [isSendingChat, setIsSendingChat] = useState(false);
    const [isSocketConnected, setIsSocketConnected] = useState(false);
    const socketRef = useRef(null);
    const selectedFriendRef = useRef(null);
    const memberSearchRef = useRef('');
    const router = useRouter();

    useEffect(() => {
        selectedFriendRef.current = selectedFriend;
    }, [selectedFriend]);

    useEffect(() => {
        memberSearchRef.current = memberSearch;
    }, [memberSearch]);

    const loadConversation = useCallback(async(friendIdOverride) => {
        const activeFriend = selectedFriendRef.current;
        const friendId = String(friendIdOverride || (activeFriend && activeFriend.id) || '');
        const token = typeof window !== 'undefined' ? window.localStorage.getItem('token') : null;

        if (!friendId || !token) {
            return;
        }

        if (socketRef.current) {
            socketRef.current.emit('chat:join', { friendId });
        }

        try {
            const response = await axios.get(`/api/social/chat?friendId=${encodeURIComponent(friendId)}`, {
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            });

            setSocialState((current) => ({
                ...current,
                chatMessages: normalizeChatMessages(response && response.data && response.data.messages),
            }));
            setSocialError('');
        } catch (err) {
            const message = err && err.response && err.response.data && err.response.data.message ?
                err.response.data.message :
                'Unable to open this chat right now.';
            setSocialError(message);
        }
    }, []);

    const loadSocialData = useCallback(async(providedToken, searchValue) => {
        const token = providedToken || (typeof window !== 'undefined' ? window.localStorage.getItem('token') : null);
        const searchTerm = typeof searchValue === 'string' ? searchValue.trim() : memberSearchRef.current.trim();

        if (!token) {
            setSocialState({...emptySocialState });
            return;
        }

        setIsSocialLoading(true);

        try {
            const response = await axios.get('/api/social', {
                headers: {
                    Authorization: `Bearer ${token}`,
                },
                params: searchTerm ? { q: searchTerm } : undefined,
            });

            const nextSocialState = normalizeSocialPayload(response.data || {});
            const activeFriend = selectedFriendRef.current;

            setSocialState((current) => ({
                ...current,
                ...nextSocialState,
            }));
            setSocialError('');

            if (activeFriend && activeFriend.id) {
                const refreshedFriend = nextSocialState.friends.find((friend) => friend.id === activeFriend.id) || null;
                setSelectedFriend(refreshedFriend);

                if (!refreshedFriend) {
                    setSocialState((current) => ({
                        ...current,
                        chatMessages: [],
                    }));
                }
            } else if (nextSocialState.friends.length) {
                setSelectedFriend(nextSocialState.friends[0]);
            }
        } catch (err) {
            const message = err && err.response && err.response.data && err.response.data.message ?
                err.response.data.message :
                'Unable to load friend requests right now.';
            setSocialError(message);
            setSocialState({...emptySocialState });
        } finally {
            setIsSocialLoading(false);
        }
    }, []);

    const loadDashboardData = useCallback(async() => {
        const token = typeof window !== 'undefined' ? window.localStorage.getItem('token') : null;
        const storedRole = typeof window !== 'undefined' ? (window.localStorage.getItem('viewerRole') || 'user') : 'user';

        if (!token) {
            setDashboardData(null);
            setSocialState({...emptySocialState });
            setSelectedFriend(null);
            setError('Please log in to view dashboard data.');
            setIsLoading(false);
            router.replace('/login');
            return;
        }

        setIsLoading(true);

        try {
            const response = await axios.get('/api/user/data', {
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            });

            const payload = response.data || {};
            const users = normalizeUsers(payload);
            const nextRole = payload.role || storedRole;
            const viewer = getViewerFromPayload(payload, nextRole, users);

            setDashboardData({
                ...payload,
                role: nextRole,
                viewer,
                users,
                count: typeof payload.count === 'number' ? payload.count : users.length,
                message: payload.message || (users.length ? 'Dashboard data loaded successfully.' : 'No saved data found yet.'),
            });
            setError('');

            if (nextRole === 'user') {
                await loadSocialData(token);
            } else {
                setSocialState({...emptySocialState });
                setSelectedFriend(null);
                setChatInput('');
                setSocialError('');
                setSocialNotice('');
            }
        } catch (err) {
            console.error('Error fetching user data', err);
            const message = err && err.response && err.response.data && err.response.data.message ?
                err.response.data.message :
                'Unable to load the dashboard. Please log in again.';

            setDashboardData(null);
            setSocialState({...emptySocialState });
            setSelectedFriend(null);
            setError(message);

            const statusCode = err && err.response ? err.response.status : null;
            if (statusCode === 401 || statusCode === 403) {
                window.localStorage.removeItem('token');
                window.localStorage.removeItem('viewerRole');
                router.replace('/login');
            }
        } finally {
            setIsLoading(false);
        }
    }, [loadSocialData, router]);

    useEffect(() => {
        if (!router.isReady) {
            return;
        }

        loadDashboardData();
    }, [loadDashboardData, router.isReady]);

    const handleLogout = () => {
        if (typeof window !== 'undefined') {
            window.localStorage.removeItem('token');
            window.localStorage.removeItem('viewerRole');
        }

        if (socketRef.current) {
            socketRef.current.disconnect();
            socketRef.current = null;
        }

        setIsSocketConnected(false);
        setSocialState({...emptySocialState });
        setSelectedFriend(null);
        setChatInput('');
        setMemberSearch('');
        setSocialError('');
        setSocialNotice('');
        router.push('/login');
    };

    const handleDeleteMember = async(userId, name) => {
        const memberId = String(userId || '');

        if (!memberId) {
            setError('Unable to delete this member because the ID is missing.');
            return;
        }

        const confirmed = window.confirm(`Delete ${name || 'this member'}?`);

        if (!confirmed) {
            return;
        }

        const token = window.localStorage.getItem('token');
        if (!token) {
            router.replace('/login');
            return;
        }

        setDeletingUserId(memberId);

        try {
            const response = await axios.delete('/api/user/data', {
                headers: {
                    Authorization: `Bearer ${token}`,
                },
                data: {
                    userId: memberId,
                },
            });

            const nextUsers = normalizeUsers((response.data && response.data.users) || response.data);

            setDashboardData((current) => current ? {
                ...current,
                users: nextUsers.length ? nextUsers : current.users.filter((user) => String(user.id || user._id) !== memberId),
                count: nextUsers.length ? nextUsers.length : Math.max(0, current.users.length - 1),
                message: (response.data && response.data.message) || current.message,
            } : current);
            setError('');
        } catch (err) {
            console.error('Error deleting member', err);
            const message = err && err.response && err.response.data && err.response.data.message ?
                err.response.data.message :
                'Unable to delete the selected member right now.';
            setError(message);
        } finally {
            setDeletingUserId('');
        }
    };

    const handleFriendAction = async(action, targetUser) => {
        const targetUserId = String(targetUser && targetUser.id || '');
        const token = typeof window !== 'undefined' ? window.localStorage.getItem('token') : null;

        if (!targetUserId || !token) {
            return;
        }

        setRequestActionUserId(`${action}:${targetUserId}`);
        setSocialError('');

        try {
            const response = await axios.post('/api/social', {
                action,
                targetUserId,
            }, {
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            });

            const nextSocialState = normalizeSocialPayload(response.data || {});
            setSocialState((current) => ({
                ...current,
                ...nextSocialState,
            }));
            setSocialNotice(response && response.data && response.data.message ? response.data.message : 'Social update saved.');

            if (action === 'accept-request') {
                const acceptedFriend = nextSocialState.friends.find((friend) => friend.id === targetUserId) || normalizeSocialUser(targetUser);
                setSelectedFriend(acceptedFriend);
                await loadConversation(targetUserId);
            }
        } catch (err) {
            const message = err && err.response && err.response.data && err.response.data.message ?
                err.response.data.message :
                'Unable to update the friend request right now.';
            setSocialError(message);
        } finally {
            setRequestActionUserId('');
        }
    };

    const handleSuggestionSearch = async(event) => {
        event.preventDefault();
        await loadSocialData(undefined, memberSearch);
        setSocialNotice(memberSearch.trim() ? `Showing matching members for "${memberSearch.trim()}".` : 'Showing the latest member suggestions.');
    };

    const handleClearSuggestionSearch = async() => {
        setMemberSearch('');
        await loadSocialData(undefined, '');
        setSocialNotice('Showing the latest member suggestions.');
    };

    const handleOpenChat = async(friend) => {
        const nextFriend = normalizeSocialUser(friend);

        if (!nextFriend.id) {
            return;
        }

        setSelectedFriend(nextFriend);
        setSocialNotice(`Chat opened with ${nextFriend.name || nextFriend.phoneNumber}.`);
        await loadConversation(nextFriend.id);
    };

    const handleSendMessage = async(event) => {
        event.preventDefault();

        const token = typeof window !== 'undefined' ? window.localStorage.getItem('token') : null;
        const messageText = chatInput.trim();

        if (!selectedFriend || !selectedFriend.id) {
            setSocialError('Choose a friend first to start chatting.');
            return;
        }

        if (!messageText) {
            setSocialError('Please write a message before sending.');
            return;
        }

        if (!token) {
            router.replace('/login');
            return;
        }

        setIsSendingChat(true);
        setSocialError('');

        try {
            const response = await axios.post('/api/social/chat', {
                friendId: selectedFriend.id,
                message: messageText,
            }, {
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            });

            setSocialState((current) => ({
                ...current,
                chatMessages: normalizeChatMessages(response && response.data && response.data.messages),
            }));
            setChatInput('');
            setSocialNotice('Message sent successfully.');
        } catch (err) {
            const message = err && err.response && err.response.data && err.response.data.message ?
                err.response.data.message :
                'Unable to send your message right now.';
            setSocialError(message);
        } finally {
            setIsSendingChat(false);
        }
    };

    const role = dashboardData && dashboardData.role ? dashboardData.role : 'user';
    const isAdmin = role === 'admin';
    const users = dashboardData && Array.isArray(dashboardData.users) ? dashboardData.users : [];
    const viewerLabel = isAdmin ?
        ((dashboardData && dashboardData.viewer && dashboardData.viewer.username) || 'admin') :
        ((dashboardData && dashboardData.viewer && (dashboardData.viewer.name || dashboardData.viewer.phoneNumber)) || 'User');
    const recordCount = dashboardData && typeof dashboardData.count === 'number' ? dashboardData.count : users.length;

    useEffect(() => {
        if (!router.isReady || isAdmin) {
            if (socketRef.current) {
                socketRef.current.disconnect();
                socketRef.current = null;
            }

            setIsSocketConnected(false);
            return undefined;
        }

        const token = typeof window !== 'undefined' ? window.localStorage.getItem('token') : null;

        if (!token) {
            setIsSocketConnected(false);
            return undefined;
        }

        let isMounted = true;

        const connectRealtime = async() => {
            try {
                await axios.get('/api/socket');
                const { io } = await
                import ('socket.io-client');

                if (socketRef.current) {
                    socketRef.current.disconnect();
                }

                const socketInstance = io({
                    path: '/api/socket_io',
                    transports: ['websocket', 'polling'],
                    auth: {
                        token,
                    },
                });

                socketRef.current = socketInstance;

                socketInstance.on('connect', () => {
                    if (!isMounted) {
                        return;
                    }

                    setIsSocketConnected(true);

                    const activeFriend = selectedFriendRef.current;
                    if (activeFriend && activeFriend.id) {
                        socketInstance.emit('chat:join', { friendId: activeFriend.id });
                    }
                });

                socketInstance.on('disconnect', () => {
                    if (isMounted) {
                        setIsSocketConnected(false);
                    }
                });

                socketInstance.on('social:update', async(payload = {}) => {
                    if (!isMounted) {
                        return;
                    }

                    if (payload.message) {
                        setSocialNotice(payload.message);
                    }

                    await loadSocialData(token);
                });

                socketInstance.on('chat:message', async(payload = {}) => {
                    if (!isMounted) {
                        return;
                    }

                    const activeFriendId = String((selectedFriendRef.current && selectedFriendRef.current.id) || '');
                    const senderId = String(payload.senderId || '');
                    const receiverId = String(payload.receiverId || '');

                    if (activeFriendId && (senderId === activeFriendId || receiverId === activeFriendId)) {
                        await loadConversation(activeFriendId);
                        return;
                    }

                    if (payload.message) {
                        setSocialNotice(`New message from ${payload.senderName || 'your friend'}.`);
                    }
                });

                socketInstance.on('connect_error', (socketError) => {
                    console.error('Realtime connection error', socketError);
                    if (isMounted) {
                        setIsSocketConnected(false);
                    }
                });
            } catch (socketError) {
                console.error('Unable to start realtime chat', socketError);
                if (isMounted) {
                    setIsSocketConnected(false);
                }
            }
        };

        connectRealtime();

        return () => {
            isMounted = false;

            if (socketRef.current) {
                socketRef.current.disconnect();
                socketRef.current = null;
            }
        };
    }, [isAdmin, loadConversation, loadSocialData, router.isReady]);

    useEffect(() => {
        if (isAdmin || isSocketConnected || !selectedFriend || !selectedFriend.id) {
            return;
        }

        loadConversation(selectedFriend.id);
        const intervalId = window.setInterval(() => {
            loadConversation(selectedFriend.id);
        }, 15000);

        return () => window.clearInterval(intervalId);
    }, [isAdmin, isSocketConnected, loadConversation, selectedFriend]);

    const styles = {
        page: {
            minHeight: '100vh',
            background: 'linear-gradient(135deg, #eef2ff 0%, #f8fafc 50%, #ecfeff 100%)',
            padding: '30px 16px',
            fontFamily: 'Arial, sans-serif',
        },
        container: {
            maxWidth: '1100px',
            margin: '0 auto',
        },
        topCard: {
            background: 'rgba(255, 255, 255, 0.85)',
            backdropFilter: 'blur(12px)',
            WebkitBackdropFilter: 'blur(12px)',
            border: '1px solid rgba(255,255,255,0.55)',
            borderRadius: '24px',
            padding: '28px',
            boxShadow: '0 18px 45px rgba(15, 23, 42, 0.08)',
            marginBottom: '20px',
        },
        badge: {
            display: 'inline-block',
            padding: '6px 14px',
            borderRadius: '999px',
            fontSize: '13px',
            fontWeight: '700',
            background: isAdmin ? '#ede9fe' : '#e0f2fe',
            color: isAdmin ? '#6d28d9' : '#0369a1',
            marginBottom: '14px',
        },
        title: {
            fontSize: '32px',
            fontWeight: '800',
            color: '#0f172a',
            margin: '0 0 10px 0',
            lineHeight: '1.2',
        },
        subtitle: {
            fontSize: '16px',
            color: '#475569',
            margin: '0 0 20px 0',
            lineHeight: '1.7',
        },
        statsRow: {
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
            gap: '16px',
            marginTop: '20px',
        },
        statCard: {
            background: '#ffffff',
            border: '1px solid #e2e8f0',
            borderRadius: '18px',
            padding: '18px',
            boxShadow: '0 8px 20px rgba(15, 23, 42, 0.05)',
        },
        statLabel: {
            fontSize: '13px',
            color: '#64748b',
            marginBottom: '8px',
        },
        statValue: {
            fontSize: '24px',
            fontWeight: '800',
            color: '#111827',
        },
        actionRow: {
            display: 'flex',
            flexWrap: 'wrap',
            gap: '12px',
            marginTop: '22px',
        },
        primaryButton: {
            padding: '12px 18px',
            borderRadius: '12px',
            border: 'none',
            background: 'linear-gradient(135deg, #2563eb, #1d4ed8)',
            color: '#fff',
            fontWeight: '700',
            fontSize: '14px',
            cursor: 'pointer',
            boxShadow: '0 10px 22px rgba(37, 99, 235, 0.22)',
        },
        secondaryButton: {
            padding: '12px 18px',
            borderRadius: '12px',
            border: '1px solid #cbd5e1',
            background: '#fff',
            color: '#0f172a',
            fontWeight: '700',
            fontSize: '14px',
            cursor: 'pointer',
        },
        errorBox: {
            background: '#fef2f2',
            border: '1px solid #fecaca',
            color: '#b91c1c',
            borderRadius: '14px',
            padding: '14px 16px',
            marginBottom: '18px',
            fontSize: '14px',
            fontWeight: '600',
        },
        infoCard: {
            background: '#ffffff',
            borderRadius: '24px',
            padding: '24px',
            boxShadow: '0 18px 45px rgba(15, 23, 42, 0.08)',
            border: '1px solid #e2e8f0',
        },
        sectionTitle: {
            fontSize: '22px',
            fontWeight: '800',
            color: '#0f172a',
            margin: '0 0 8px 0',
        },
        sectionText: {
            fontSize: '15px',
            color: '#475569',
            margin: '0 0 12px 0',
            lineHeight: '1.7',
        },
        messageText: {
            fontSize: '14px',
            color: '#334155',
            margin: '10px 0 18px 0',
            fontWeight: '600',
        },
        grid: {
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
            gap: '18px',
            marginTop: '20px',
        },
        userCard: {
            background: 'linear-gradient(180deg, #ffffff 0%, #f8fafc 100%)',
            border: '1px solid #e2e8f0',
            borderRadius: '20px',
            padding: '20px',
            boxShadow: '0 12px 24px rgba(15, 23, 42, 0.06)',
        },
        userHeader: {
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '10px',
            marginBottom: '16px',
            flexWrap: 'wrap',
        },
        avatar: {
            width: '48px',
            height: '48px',
            borderRadius: '50%',
            background: 'linear-gradient(135deg, #2563eb, #7c3aed)',
            color: '#fff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontWeight: '800',
            fontSize: '18px',
            boxShadow: '0 8px 18px rgba(37, 99, 235, 0.2)',
        },
        nameWrap: {
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
        },
        userName: {
            fontSize: '18px',
            fontWeight: '800',
            color: '#0f172a',
            margin: 0,
        },
        userPhone: {
            fontSize: '13px',
            color: '#64748b',
            margin: '4px 0 0 0',
        },
        dataList: {
            display: 'grid',
            gap: '10px',
        },
        dataRow: {
            background: '#fff',
            border: '1px solid #edf2f7',
            borderRadius: '12px',
            padding: '10px 12px',
        },
        dataLabel: {
            fontSize: '12px',
            fontWeight: '700',
            color: '#64748b',
            marginBottom: '4px',
            textTransform: 'uppercase',
            letterSpacing: '0.4px',
        },
        dataValue: {
            fontSize: '15px',
            color: '#111827',
            fontWeight: '600',
            wordBreak: 'break-word',
        },
        deleteButton: {
            marginTop: '16px',
            width: '100%',
            padding: '12px 14px',
            borderRadius: '12px',
            border: 'none',
            background: 'linear-gradient(135deg, #ef4444, #dc2626)',
            color: '#fff',
            fontWeight: '700',
            cursor: 'pointer',
            boxShadow: '0 10px 20px rgba(239, 68, 68, 0.18)',
        },
        emptyState: {
            textAlign: 'center',
            padding: '32px 16px',
            color: '#64748b',
            fontSize: '15px',
        },
        loadingBox: {
            textAlign: 'center',
            padding: '50px 20px',
            fontSize: '16px',
            fontWeight: '700',
            color: '#334155',
        },
        socialGrid: {
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
            gap: '16px',
            marginTop: '18px',
        },
        socialCard: {
            background: '#f8fbff',
            border: '1px solid #dbeafe',
            borderRadius: '18px',
            padding: '18px',
        },
        socialCardWide: {
            gridColumn: '1 / -1',
        },
        socialCardTitle: {
            margin: '0 0 12px 0',
            fontSize: '18px',
            fontWeight: '800',
            color: '#0f172a',
        },
        miniList: {
            display: 'grid',
            gap: '10px',
        },
        miniRow: {
            background: '#fff',
            border: '1px solid #e2e8f0',
            borderRadius: '14px',
            padding: '12px',
        },
        miniName: {
            margin: '0 0 4px 0',
            fontSize: '15px',
            fontWeight: '800',
            color: '#0f172a',
        },
        miniMeta: {
            margin: 0,
            fontSize: '13px',
            color: '#64748b',
            lineHeight: '1.6',
        },
        smallActionRow: {
            display: 'flex',
            flexWrap: 'wrap',
            gap: '8px',
            marginTop: '10px',
        },
        smallPrimaryButton: {
            padding: '9px 12px',
            borderRadius: '10px',
            border: 'none',
            background: 'linear-gradient(135deg, #10b981, #059669)',
            color: '#fff',
            fontWeight: '700',
            fontSize: '13px',
            cursor: 'pointer',
        },
        smallSecondaryButton: {
            padding: '9px 12px',
            borderRadius: '10px',
            border: '1px solid #cbd5e1',
            background: '#fff',
            color: '#0f172a',
            fontWeight: '700',
            fontSize: '13px',
            cursor: 'pointer',
        },
        helperText: {
            fontSize: '14px',
            color: '#64748b',
            lineHeight: '1.7',
            margin: 0,
        },
        statusText: {
            margin: '8px 0 0 0',
            fontSize: '12px',
            color: '#64748b',
        },
        searchRow: {
            display: 'flex',
            flexWrap: 'wrap',
            gap: '8px',
            alignItems: 'center',
            marginBottom: '12px',
        },
        searchInput: {
            flex: '1 1 180px',
            minWidth: '0',
            borderRadius: '12px',
            border: '1px solid #cbd5e1',
            padding: '10px 12px',
            background: '#fff',
            color: '#0f172a',
            fontSize: '14px',
            outline: 'none',
        },
        suggestionPill: {
            display: 'inline-block',
            marginTop: '8px',
            padding: '6px 10px',
            borderRadius: '999px',
            background: '#ecfeff',
            color: '#0f766e',
            fontSize: '12px',
            fontWeight: '700',
        },
        chatShell: {
            display: 'grid',
            gridTemplateColumns: 'minmax(220px, 280px) 1fr',
            gap: '16px',
            alignItems: 'stretch',
        },
        chatSidebar: {
            display: 'grid',
            gap: '10px',
        },
        chatFriendButton: {
            textAlign: 'left',
            padding: '12px 14px',
            borderRadius: '14px',
            border: '1px solid #cbd5e1',
            background: '#fff',
            cursor: 'pointer',
            color: '#0f172a',
            fontWeight: '700',
        },
        chatFriendButtonActive: {
            border: '1px solid #2563eb',
            background: '#eff6ff',
            color: '#1d4ed8',
            boxShadow: '0 10px 18px rgba(37, 99, 235, 0.12)',
        },
        chatWindow: {
            background: '#fff',
            border: '1px solid #dbeafe',
            borderRadius: '18px',
            padding: '16px',
            minHeight: '280px',
            display: 'flex',
            flexDirection: 'column',
            gap: '12px',
        },
        chatMessages: {
            display: 'grid',
            gap: '10px',
            maxHeight: '320px',
            overflowY: 'auto',
            paddingRight: '4px',
        },
        chatBubbleOwn: {
            justifySelf: 'end',
            maxWidth: '80%',
            background: 'linear-gradient(135deg, #2563eb, #1d4ed8)',
            color: '#fff',
            padding: '10px 12px',
            borderRadius: '14px 14px 4px 14px',
            boxShadow: '0 8px 16px rgba(37, 99, 235, 0.18)',
        },
        chatBubbleOther: {
            justifySelf: 'start',
            maxWidth: '80%',
            background: '#e2e8f0',
            color: '#0f172a',
            padding: '10px 12px',
            borderRadius: '14px 14px 14px 4px',
        },
        chatTimestamp: {
            display: 'block',
            marginTop: '6px',
            fontSize: '11px',
            opacity: 0.78,
        },
        chatComposer: {
            display: 'grid',
            gap: '10px',
            marginTop: '8px',
        },
        textarea: {
            width: '100%',
            boxSizing: 'border-box',
            minHeight: '84px',
            borderRadius: '14px',
            border: '1px solid #cbd5e1',
            padding: '12px 14px',
            fontFamily: 'Arial, sans-serif',
            fontSize: '14px',
            resize: 'vertical',
            outline: 'none',
        },
    };

    const details = isLoading ?
        h('div', { style: styles.loadingBox }, 'Loading your dashboard data...') :
        dashboardData ?
        h(
            'div', { style: styles.infoCard },
            h('h3', { style: styles.sectionTitle }, isAdmin ? 'Dashboard Overview' : 'Your Profile Overview'),
            h('p', { style: styles.sectionText }, `Logged in as: ${viewerLabel}`),
            h(
                'p', { style: styles.sectionText },
                isAdmin ? 'Admin can view all saved user details and delete members.' : 'You can view only your own saved details.'
            ),
            dashboardData.message ? h('p', { style: styles.messageText }, dashboardData.message) : null,
            users.length ?
            h(
                'div',
                null,
                h('h3', { style: {...styles.sectionTitle, marginTop: '8px' } }, isAdmin ? 'All Saved User Data' : 'Your Saved Details'),
                h(
                    'div', { style: styles.grid },
                    users.map((user) => {
                        const memberId = String(user.id || user._id || user.phoneNumber || user.phone || 'member');

                        return h(
                            'div', {
                                key: memberId,
                                style: styles.userCard,
                            },
                            h(
                                'div', { style: styles.userHeader },
                                h(
                                    'div', { style: styles.nameWrap },
                                    h(
                                        'div', { style: styles.avatar },
                                        (user.name || 'U').charAt(0).toUpperCase()
                                    ),
                                    h(
                                        'div',
                                        null,
                                        h('p', { style: styles.userName }, displayValue(user.name)),
                                        h('p', { style: styles.userPhone }, displayValue(user.phoneNumber || user.phone))
                                    )
                                )
                            ),
                            h(
                                'div', { style: styles.dataList },
                                h(
                                    'div', { style: styles.dataRow },
                                    h('div', { style: styles.dataLabel }, 'Location'),
                                    h('div', { style: styles.dataValue }, displayValue(user.location))
                                ),
                                h(
                                    'div', { style: styles.dataRow },
                                    h('div', { style: styles.dataLabel }, 'Blood Group'),
                                    h('div', { style: styles.dataValue }, displayValue(user.bloodGroup))
                                ),
                                h(
                                    'div', { style: styles.dataRow },
                                    h('div', { style: styles.dataLabel }, 'Present Location'),
                                    h('div', { style: styles.dataValue }, displayValue(user.presentLocation))
                                ),
                                h(
                                    'div', { style: styles.dataRow },
                                    h('div', { style: styles.dataLabel }, 'Occupation'),
                                    h('div', { style: styles.dataValue }, displayValue(user.occupation))
                                )
                            ),
                            isAdmin ? h(
                                'button', {
                                    type: 'button',
                                    onClick: () => handleDeleteMember(memberId, user.name),
                                    disabled: deletingUserId === memberId,
                                    style: {
                                        ...styles.deleteButton,
                                        opacity: deletingUserId === memberId ? 0.7 : 1,
                                        cursor: deletingUserId === memberId ? 'not-allowed' : 'pointer',
                                    },
                                },
                                deletingUserId === memberId ? 'Deleting...' : 'Delete Member'
                            ) : null
                        );
                    })
                )
            ) :
            h('div', { style: styles.emptyState }, isAdmin ? 'No user data found yet.' : 'No saved details were found for your account.')
        ) :
        !error ?
        h('div', { style: styles.emptyState }, 'No data available yet.') :
        null;

    const friendCount = socialState && socialState.socialSummary && typeof socialState.socialSummary.friendCount === 'number' ? socialState.socialSummary.friendCount : socialState.friends.length;
    const pendingCount = socialState && socialState.socialSummary && typeof socialState.socialSummary.pendingCount === 'number' ? socialState.socialSummary.pendingCount : socialState.friendRequests.length;
    const normalizedMemberSearch = memberSearch.trim().toLowerCase();
    const displayedSuggestedMembers = normalizedMemberSearch ?
        socialState.discover.filter((member) => [member.name, member.phoneNumber, member.location, member.presentLocation, member.occupation, member.suggestionReason]
            .some((value) => String(value || '').toLowerCase().includes(normalizedMemberSearch))) :
        socialState.discover;
    const socialPanel = !isLoading && dashboardData && !isAdmin ?
        h(
            'div', { style: {...styles.infoCard, marginTop: '20px' } },
            h(
                'div', { style: styles.userHeader },
                h(
                    'div',
                    null,
                    h('h3', { style: styles.sectionTitle }, 'Friend Requests & Chat'),
                    h('p', { style: styles.sectionText }, isSocketConnected ? 'Socket.io is connected. Friend requests and chat now update in real time.' : 'Realtime chat is reconnecting. You can still refresh manually if needed.')
                ),
                h(
                    'button', {
                        type: 'button',
                        onClick: () => loadSocialData(),
                        style: styles.secondaryButton,
                    },
                    'Refresh Social'
                )
            ),
            socialError ? h('div', { style: styles.errorBox }, socialError) : null,
            socialNotice ? h('p', { style: styles.messageText }, socialNotice) : null,
            isSocialLoading ?
            h('div', { style: styles.loadingBox }, 'Loading friend requests and chat...') :
            h(
                'div', { style: styles.socialGrid },
                h(
                    'div', { style: styles.socialCard },
                    h('h4', { style: styles.socialCardTitle }, `Requests (${pendingCount})`),
                    socialState.friendRequests.length ?
                    h(
                        'div', { style: styles.miniList },
                        socialState.friendRequests.map((request) => {
                            const acceptKey = `accept-request:${request.id}`;
                            const declineKey = `decline-request:${request.id}`;

                            return h(
                                'div', { key: `request-${request.id}`, style: styles.miniRow },
                                h('p', { style: styles.miniName }, displayValue(request.name)),
                                h('p', { style: styles.miniMeta }, `Phone: ${displayValue(request.phoneNumber)}`),
                                request.createdAt ? h('p', { style: styles.statusText }, `Requested: ${formatChatTime(request.createdAt)}`) : null,
                                h(
                                    'div', { style: styles.smallActionRow },
                                    h(
                                        'button', {
                                            type: 'button',
                                            onClick: () => handleFriendAction('accept-request', request),
                                            disabled: Boolean(requestActionUserId),
                                            style: {
                                                ...styles.smallPrimaryButton,
                                                opacity: requestActionUserId === acceptKey ? 0.75 : 1,
                                                cursor: requestActionUserId ? 'not-allowed' : 'pointer',
                                            },
                                        },
                                        requestActionUserId === acceptKey ? 'Accepting...' : 'Accept'
                                    ),
                                    h(
                                        'button', {
                                            type: 'button',
                                            onClick: () => handleFriendAction('decline-request', request),
                                            disabled: Boolean(requestActionUserId),
                                            style: {
                                                ...styles.smallSecondaryButton,
                                                opacity: requestActionUserId === declineKey ? 0.75 : 1,
                                                cursor: requestActionUserId ? 'not-allowed' : 'pointer',
                                            },
                                        },
                                        requestActionUserId === declineKey ? 'Declining...' : 'Decline'
                                    )
                                )
                            );
                        })
                    ) :
                    h('p', { style: styles.helperText }, 'No incoming friend requests yet.'),
                    h('h4', { style: {...styles.socialCardTitle, marginTop: '16px' } }, 'Sent Requests'),
                    socialState.sentRequests.length ?
                    h(
                        'div', { style: styles.miniList },
                        socialState.sentRequests.map((request) =>
                            h(
                                'div', { key: `sent-${request.id}`, style: styles.miniRow },
                                h('p', { style: styles.miniName }, displayValue(request.name)),
                                h('p', { style: styles.miniMeta }, `Phone: ${displayValue(request.phoneNumber)}`),
                                h('p', { style: styles.statusText }, 'Waiting for approval.')
                            )
                        )
                    ) :
                    h('p', { style: styles.helperText }, 'You have not sent any requests yet.')
                ),
                h(
                    'div', { style: styles.socialCard },
                    h('h4', { style: styles.socialCardTitle }, `Suggested Members (${displayedSuggestedMembers.length})`),
                    h('p', { style: {...styles.helperText, marginBottom: '12px' } }, 'Search by name, phone, location, or occupation to quickly find matching member suggestions.'),
                    h(
                        'form', {
                            onSubmit: handleSuggestionSearch,
                            style: styles.searchRow,
                        },
                        h('input', {
                            type: 'search',
                            value: memberSearch,
                            onChange: (event) => setMemberSearch(event.target.value),
                            placeholder: 'Search members by name or some words...',
                            style: styles.searchInput,
                        }),
                        h(
                            'button', {
                                type: 'submit',
                                style: styles.smallPrimaryButton,
                            },
                            'Search'
                        ),
                        memberSearch ?
                        h(
                            'button', {
                                type: 'button',
                                onClick: handleClearSuggestionSearch,
                                style: styles.smallSecondaryButton,
                            },
                            'Clear'
                        ) : null
                    ),
                    memberSearch.trim() ? h('p', { style: styles.statusText }, `Live matches found: ${displayedSuggestedMembers.length}`) : null,
                    displayedSuggestedMembers.length ?
                    h(
                        'div', { style: styles.miniList },
                        displayedSuggestedMembers.map((member) => {
                            const sendKey = `send-request:${member.id}`;

                            return h(
                                'div', { key: `discover-${member.id}`, style: styles.miniRow },
                                h('p', { style: styles.miniName }, displayValue(member.name)),
                                h('p', { style: styles.miniMeta }, `Phone: ${displayValue(member.phoneNumber)}`),
                                h('p', { style: styles.miniMeta }, `Location: ${displayValue(member.presentLocation || member.location)}`),
                                member.suggestionReason ? h('p', { style: styles.suggestionPill }, member.suggestionReason) : null,
                                h(
                                    'div', { style: styles.smallActionRow },
                                    h(
                                        'button', {
                                            type: 'button',
                                            onClick: () => handleFriendAction('send-request', member),
                                            disabled: Boolean(requestActionUserId),
                                            style: {
                                                ...styles.smallPrimaryButton,
                                                opacity: requestActionUserId === sendKey ? 0.75 : 1,
                                                cursor: requestActionUserId ? 'not-allowed' : 'pointer',
                                            },
                                        },
                                        requestActionUserId === sendKey ? 'Sending...' : 'Send Request'
                                    )
                                )
                            );
                        })
                    ) :
                    h('p', { style: styles.helperText }, memberSearch.trim() ? 'No members matched that search yet. Try another name or keyword.' : 'No new members are available for suggestions right now.')
                ),
                h(
                    'div', { style: {...styles.socialCard, ...styles.socialCardWide } },
                    h('h4', { style: styles.socialCardTitle }, `Friends Chat (${friendCount})`),
                    socialState.friends.length ?
                    h(
                        'div', { style: styles.chatShell },
                        h(
                            'div', { style: styles.chatSidebar },
                            socialState.friends.map((friend) => {
                                const isActiveFriend = selectedFriend && selectedFriend.id === friend.id;

                                return h(
                                    'button', {
                                        key: `friend-${friend.id}`,
                                        type: 'button',
                                        onClick: () => handleOpenChat(friend),
                                        style: {
                                            ...styles.chatFriendButton,
                                            ...(isActiveFriend ? styles.chatFriendButtonActive : {}),
                                        },
                                    },
                                    h('span', { style: { display: 'block', fontSize: '14px' } }, displayValue(friend.name)),
                                    h('span', { style: { display: 'block', marginTop: '4px', fontSize: '12px', fontWeight: '500', color: isActiveFriend ? '#1d4ed8' : '#64748b' } }, displayValue(friend.phoneNumber))
                                );
                            })
                        ),
                        h(
                            'div', { style: styles.chatWindow },
                            selectedFriend ?
                            h(
                                'div', null,
                                h('h4', { style: {...styles.socialCardTitle, marginBottom: '6px' } }, `Chat with ${displayValue(selectedFriend.name || selectedFriend.phoneNumber)}`),
                                h('p', { style: styles.sectionText }, isSocketConnected ? 'Messages update instantly with Socket.io while this chat stays open.' : 'Realtime chat will reconnect automatically. Messages still refresh while this chat stays open.'),
                                h(
                                    'div', { style: styles.chatMessages },
                                    socialState.chatMessages.length ?
                                    socialState.chatMessages.map((item) =>
                                        h(
                                            'div', {
                                                key: item.id,
                                                style: item.isOwnMessage ? styles.chatBubbleOwn : styles.chatBubbleOther,
                                            },
                                            h('div', null, item.message),
                                            formatChatTime(item.createdAt) ? h('span', { style: styles.chatTimestamp }, formatChatTime(item.createdAt)) : null
                                        )
                                    ) :
                                    h('p', { style: styles.helperText }, `No messages yet. Say hello to ${displayValue(selectedFriend.name || selectedFriend.phoneNumber)}.`)
                                ),
                                h(
                                    'form', {
                                        onSubmit: handleSendMessage,
                                        style: styles.chatComposer,
                                    },
                                    h('textarea', {
                                        value: chatInput,
                                        onChange: (event) => setChatInput(event.target.value),
                                        placeholder: 'Type your message here...',
                                        rows: 3,
                                        style: styles.textarea,
                                    }),
                                    h(
                                        'button', {
                                            type: 'submit',
                                            disabled: isSendingChat,
                                            style: {
                                                ...styles.primaryButton,
                                                opacity: isSendingChat ? 0.75 : 1,
                                                cursor: isSendingChat ? 'not-allowed' : 'pointer',
                                            },
                                        },
                                        isSendingChat ? 'Sending...' : 'Send Message'
                                    )
                                )
                            ) :
                            h('p', { style: styles.helperText }, 'Select a friend to open the chat window.')
                        )
                    ) :
                    h('p', { style: styles.helperText }, 'Accept a friend request first, then your private chat box will appear here.')
                )
            )
        ) :
        null;

    return h(
        'div', { style: styles.page },
        h(
            'div', { style: styles.container },
            h(
                'div', { style: styles.topCard },
                h('div', { style: styles.badge }, isAdmin ? 'Admin Access' : 'User Access'),
                h('h2', { style: styles.title }, isAdmin ? 'Admin Dashboard' : 'User Dashboard'),
                h('p', { style: styles.subtitle }, 'A clean and responsive dashboard to manage and view saved member information.'),
                h(
                    'div', { style: styles.statsRow },
                    h(
                        'div', { style: styles.statCard },
                        h('div', { style: styles.statLabel }, 'Logged In As'),
                        h('div', { style: styles.statValue }, viewerLabel)
                    ),
                    h(
                        'div', { style: styles.statCard },
                        h('div', { style: styles.statLabel }, 'Role'),
                        h('div', { style: styles.statValue }, isAdmin ? 'Admin' : 'User')
                    ),
                    h(
                        'div', { style: styles.statCard },
                        h('div', { style: styles.statLabel }, 'Records Found'),
                        h('div', { style: styles.statValue }, String(recordCount))
                    )
                ),
                h(
                    'div', { style: styles.actionRow },
                    h(
                        'button', {
                            type: 'button',
                            onClick: loadDashboardData,
                            style: styles.primaryButton,
                        },
                        'Refresh Data'
                    ),
                    h(
                        'button', {
                            type: 'button',
                            onClick: handleLogout,
                            style: styles.secondaryButton,
                        },
                        'Logout'
                    )
                )
            ),
            error ? h('div', { style: styles.errorBox }, error) : null,
            details,
            socialPanel
        )
    );
}