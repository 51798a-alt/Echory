import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { initializeFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = initializeFirestore(app, {
  experimentalForceLongPolling: true,
  experimentalAutoDetectLongPolling: false,
}, firebaseConfig.firestoreDatabaseId);

// Connection test as required by instructions
async function testConnection() {
  try {
    // We import this here to avoid issues if needed
    const { doc, getDocFromServer } = await import('firebase/firestore');
    await getDocFromServer(doc(db, 'test', 'connection'));
    console.log("Firestore connected successfully.");
  } catch (error: any) {
    if (error?.code === 'permission-denied') {
      console.log("Firestore connection test: Permission denied (this is expected if document doesn't exist, but connection is likely okay).");
    } else {
      console.error("Firestore connection error:", error);
    }
  }
}

testConnection();
