
require('dotenv').config({ path: '../.env' });
const admin = require('firebase-admin');

async function probeFirestore() {
    console.log('--- Probing Firestore ---');
    try {
        const projectId = process.env.FIREBASE_PROJECT_ID;
        const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
        const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n');

        if (!projectId || !clientEmail || !privateKey) {
            console.error('Missing Firebase credentials in .env');
            return;
        }

        if (!admin.apps.length) {
            admin.initializeApp({
                credential: admin.credential.cert({
                    projectId,
                    clientEmail,
                    privateKey,
                }),
                projectId: projectId,
            });
        }

        const db = admin.firestore();
        // Try to read a dummy doc or list collections
        // Just checking connectivity
        console.log('Connected to Firestore. Project:', projectId);

        const testUserId = 'test_user_id';
        const docRef = db.collection('progress').doc(testUserId);
        const doc = await docRef.get();

        if (doc.exists) {
            console.log('Found user progress doc:', doc.id);
            console.log('Data:', doc.data());
        } else {
            console.log('User progress doc not found (expected for test_user_id), but connection valid.');
        }

    } catch (e) {
        console.error('Firestore Probe Error:', e);
    }
}

probeFirestore();
