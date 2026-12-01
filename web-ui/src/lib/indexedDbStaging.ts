/**
 * Client-side IndexedDB PDF staging buffer (Constitution Principle III & RA 10173).
 * Unpaid online e-wallet PDFs stay in browser storage until payment confirms, and are wiped on logout.
 */

const DB_NAME = "printonomi_staging_db";
const STORE_NAME = "staged_pdfs";
const DB_VERSION = 1;

function openStagingDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB unavailable"));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "key" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveStagedPdfBuffer(key: string, file: File): Promise<void> {
  try {
    const db = await openStagingDb();
    const arrayBuffer = await file.arrayBuffer();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).put({
        key,
        filename: file.name,
        size: file.size,
        savedAt: Date.now(),
        data: arrayBuffer,
      });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Graceful no-op in restricted/private environments
  }
}

export async function getStagedPdfFile(key: string): Promise<File | null> {
  try {
    const db = await openStagingDb();
    const record = await new Promise<{ filename: string; data: ArrayBuffer } | undefined>(
      (resolve, reject) => {
        const tx = db.transaction(STORE_NAME, "readonly");
        const req = tx.objectStore(STORE_NAME).get(key);
        req.onsuccess = () => resolve(req.result as { filename: string; data: ArrayBuffer } | undefined);
        req.onerror = () => reject(req.error);
      },
    );
    db.close();
    if (!record || !record.data) return null;
    return new File([record.data], record.filename || "document.pdf", {
      type: "application/pdf",
    });
  } catch {
    return null;
  }
}

export async function removeStagedPdfBuffer(key: string): Promise<void> {
  try {
    const db = await openStagingDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Graceful no-op
  }
}

export async function clearAllStagedPdfBuffers(): Promise<void> {
  try {
    const db = await openStagingDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Graceful no-op
  }
}
