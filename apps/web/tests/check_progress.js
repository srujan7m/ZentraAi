require('dotenv').config({ path: '../.env' });
const admin = require('firebase-admin');
const fs = require('fs');

const USER_ID = 'user_36jolC0w9oUhBVlT0Yf002vddAH';

async function probe() {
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

    // Check progress document
    console.log('=== Progress Document ===');
    const progressDoc = await db.collection('progress').doc(USER_ID).get();
    if (progressDoc.exists) {
        const data = progressDoc.data();
        fs.writeFileSync('./tests/progress_data.json', JSON.stringify(data, null, 2));
        console.log('Written to progress_data.json');
    }

    // Check roadmap topics for comparison
    console.log('\n=== Roadmap Topics ===');
    const roadmaps = await db.collection('roadmaps').where('userId', '==', USER_ID).get();
    roadmaps.docs.forEach(doc => {
        const data = doc.data();
        console.log(`Roadmap: ${data.technology}`);
        data.modules?.forEach((mod, i) => {
            console.log(`  Module ${i + 1}: ${mod.title}`);
            mod.topics?.forEach(topic => console.log(`    - ${topic}`));
        });
    });
}

probe().catch(console.error);
