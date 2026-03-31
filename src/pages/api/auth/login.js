// pages/api/auth/login.js
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import connectDb from '../../../lib/db';
import User from '../../../models/User';

const ADMIN_LOGIN = 'admin';
const ADMIN_PASSWORD = '!@#$2002rimon';
const JWT_SECRET = process.env.JWT_SECRET || 'admin-dashboard-secret';

const loginHandler = async(req, res) => {
    if (req.method !== 'POST') {
        res.setHeader('Allow', ['POST']);
        return res.status(405).json({ message: 'Method not allowed' });
    }

    try {
        const { username, phoneNumber, password } = req.body;
        const loginId = String(username || phoneNumber || '').trim();

        if (!loginId || !password) {
            return res.status(400).json({ message: 'Login ID and password are required' });
        }

        if (loginId.toLowerCase() === ADMIN_LOGIN) {
            if (password !== ADMIN_PASSWORD) {
                return res.status(401).json({ message: 'Invalid admin password' });
            }

            const adminToken = jwt.sign({
                    role: 'admin',
                    username: ADMIN_LOGIN,
                },
                JWT_SECRET, { expiresIn: '8h' }
            );

            return res.status(200).json({
                token: adminToken,
                user: {
                    username: ADMIN_LOGIN,
                    role: 'admin',
                },
            });
        }

        await connectDb();
        const existingUser = await User.findOne({ phoneNumber: loginId });

        if (!existingUser) {
            return res.status(401).json({ message: 'User not found. Please sign up first.' });
        }

        const passwordMatches = await bcrypt.compare(password, existingUser.password);

        if (!passwordMatches) {
            return res.status(401).json({ message: 'Invalid phone number or password' });
        }

        const userToken = jwt.sign({
                role: 'user',
                userId: String(existingUser._id),
                phoneNumber: existingUser.phoneNumber,
                name: existingUser.name,
            },
            JWT_SECRET, { expiresIn: '8h' }
        );

        return res.status(200).json({
            token: userToken,
            user: {
                id: String(existingUser._id),
                name: existingUser.name,
                phoneNumber: existingUser.phoneNumber,
                role: 'user',
            },
        });
    } catch (error) {
        console.error('Login error:', error);
        return res.status(500).json({ message: 'Internal server error' });
    }
};

export default loginHandler;