
import * as admin from 'firebase-admin';

let db: admin.firestore.Firestore | null = null;

try {
    if (!admin.apps.length) {
        const projectId = process.env.FIREBASE_PROJECT_ID;
        const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
        const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n');

        if (projectId && clientEmail && privateKey) {
            admin.initializeApp({
                credential: admin.credential.cert({
                    projectId,
                    clientEmail,
                    privateKey,
                }),
                projectId: projectId,
            });
            db = admin.firestore();
            console.log('✅ Firebase Admin initialized successfully');
        } else {
            console.log('⚠️  Firebase env vars missing - running without database (local dev mode)');
            console.log('   This is normal for local development. Data will be stored in browser.');
        }
    } else {
        db = admin.firestore();
    }
} catch (error) {
    console.error('❌ Firebase Admin initialization error:', error);
    console.log('   Continuing without Firebase - using local storage only');
    db = null;
}

export { db };
