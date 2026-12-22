const DB_NAME = 'examprep_offline';
const STORE_NAME = 'attempt_answers';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'key' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveLocalAnswer(
  attemptId: string,
  questionVersionId: string,
  selectedOptionKey: string | null,
  isMarkedForReview: boolean,
): Promise<void> {
  if (typeof indexedDB === 'undefined') return;
  try {
    const db = await openDb();
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put({
      key: `${attemptId}:${questionVersionId}`,
      attemptId,
      questionVersionId,
      selectedOptionKey,
      isMarkedForReview,
      updatedAt: Date.now(),
    });
  } catch {
    // Ignore IndexedDB errors in restricted contexts
  }
}

export async function clearLocalAttemptAnswers(attemptId: string): Promise<void> {
  if (typeof indexedDB === 'undefined') return;
  try {
    const db = await openDb();
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const req = store.getAllKeys();
    req.onsuccess = () => {
      for (const k of req.result) {
        if (typeof k === 'string' && k.startsWith(`${attemptId}:`)) {
          store.delete(k);
        }
      }
    };
  } catch {
    // Ignore
  }
}
