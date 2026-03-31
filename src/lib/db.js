// lib/db.js
import fs from 'fs';
import mongoose from 'mongoose';
import path from 'path';
import { fileURLToPath } from 'url';

const filename = fileURLToPath(
    import.meta.url);
const dirname = path.dirname(filename);
const appRoot = path.resolve(dirname, '../../');
const envCandidates = [
    path.join(process.cwd(), '.env'),
    path.join(process.cwd(), '.env.local'),
    path.join(process.cwd(), 'my-app', '.env'),
    path.join(process.cwd(), 'my-app', '.env.local'),
    path.join(appRoot, '.env'),
    path.join(appRoot, '.env.local'),
];
const envPath = envCandidates.find((candidate, index) => envCandidates.indexOf(candidate) === index && fs.existsSync(candidate));

const loadLocalEnv = () => {
    if (!envPath) {
        return;
    }

    const envFile = fs.readFileSync(envPath, 'utf8');

    envFile.split(/\r?\n/).forEach((line) => {
        const trimmedLine = line.trim();

        if (!trimmedLine || trimmedLine.startsWith('#')) {
            return;
        }

        const separatorIndex = trimmedLine.indexOf('=');
        if (separatorIndex === -1) {
            return;
        }

        const key = trimmedLine.slice(0, separatorIndex).trim();
        let value = trimmedLine.slice(separatorIndex + 1).trim();

        if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
            value = value.slice(1, -1);
        }

        if (!process.env[key]) {
            process.env[key] = value;
        }
    });
};

loadLocalEnv();

const globalMongoose = globalThis;

const connectDb = async() => {
    const mongoUri = process.env.MONGO_URI || process.env.MONGODB_URI;

    if (!mongoUri) {
        throw new Error('Missing MongoDB connection string. Set MONGO_URI or MONGODB_URI.');
    }

    if (!globalMongoose.__mongooseCache) {
        globalMongoose.__mongooseCache = { conn: null, promise: null };
    }

    const cached = globalMongoose.__mongooseCache;

    if (cached.conn) {
        return cached.conn;
    }

    if (!cached.promise) {
        cached.promise = mongoose.connect(mongoUri).then((mongooseInstance) => mongooseInstance);
    }

    cached.conn = await cached.promise;
    return cached.conn;
};

export default connectDb;