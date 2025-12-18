require('dotenv').config({ path: '../.env' });
const admin = require('firebase-admin');
const fs = require('fs');

const USER_ID = 'user_36jolC0w9oUhBVlT0Yf002vddAH';
const OUTPUT_FILE = './tests/probe_output.txt';

async function probe() {
    let output = '=== Firestore Data Verification ===\n\n';

    const projectId = process.env.FIREBASE_PROJECT_ID;
    const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
    const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n');

    if (!admin.apps.length) {
        admin.initializeApp({
            credential: admin.credential.cert({ projectId, clientEmail, privateKey }),
            projectId,
        });
    }

    const db = admin.firestore();
    output += `Connected to: ${projectId}\n\n`;

    // 1. List ALL roadmaps
    const allRoadmaps = await db.collection('roadmaps').get();
    output += `Roadmaps in DB: ${allRoadmaps.size}\n`;
    for (const doc of allRoadmaps.docs) {
        const d = doc.data();
        output += `  - ID: ${doc.id}\n    userId: ${d.userId}\n    tech: ${d.technology}\n`;
    }

    // 2. Query for specific user
    output += `\nQuery for userId == ${USER_ID}\n`;
    const userRoadmaps = await db.collection('roadmaps').where('userId', '==', USER_ID).get();
    output += `Matches: ${userRoadmaps.size}\n`;

    // 3. Assessments
    const allAssess = await db.collection('assessments').get();
    output += `\nAssessments in DB: ${allAssess.size}\n`;
    for (const doc of allAssess.docs) {
        const d = doc.data();
        output += `  - ID: ${doc.id}\n    user_id: ${d.user_id}\n    topic: ${d.topic}\n    score: ${d.score}\n`;
    }

    fs.writeFileSync(OUTPUT_FILE, output);
    console.log('Output written to', OUTPUT_FILE);
}

probe().catch(console.error);
