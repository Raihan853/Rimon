// pages/api/auth/signup.js
import bcrypt from 'bcryptjs';
import connectDb from '../../../lib/db';
import User from '../../../models/User';

const cleanValue = (value) => typeof value === 'string' ? value.trim() : '';

const signupHandler = async(req, res) => {
    if (req.method !== 'POST') {
        res.setHeader('Allow', ['POST']);
        return res.status(405).json({ message: 'Method not allowed' });
    }

    try {
        await connectDb();

        const name = cleanValue(req.body && req.body.name);
        const phoneNumber = cleanValue(req.body && req.body.phoneNumber);
        const location = cleanValue(req.body && req.body.location);
        const bloodGroup = cleanValue(req.body && req.body.bloodGroup);
        const presentLocation = cleanValue(req.body && req.body.presentLocation);
        const occupation = cleanValue(req.body && req.body.occupation);
        const password = cleanValue(req.body && req.body.password);

        if (!name || !phoneNumber || !location || !bloodGroup || !presentLocation || !occupation || !password) {
            return res.status(400).json({ message: 'Please provide all required signup details.' });
        }

        if (password.length < 4) {
            return res.status(400).json({ message: 'Password must be at least 4 characters long.' });
        }

        const userExists = await User.findOne({ phoneNumber });
        if (userExists) {
            return res.status(400).json({ message: 'User already exists' });
        }

        const hashedPassword = await bcrypt.hash(password, 12);

        const newUser = new User({
            name,
            phoneNumber,
            location,
            bloodGroup,
            presentLocation,
            occupation,
            password: hashedPassword,
        });

        await newUser.save();
        return res.status(201).json({ message: 'User created successfully' });
    } catch (error) {
        console.error('Signup error:', error);
        return res.status(500).json({ message: 'Internal server error' });
    }
};

export default signupHandler;