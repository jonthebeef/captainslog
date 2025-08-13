import localForage from 'localforage';
import type { JournalEntry, Summary } from '../types';
import { blobToBase64, base64ToBlob } from './audio';

localForage.config({
  name: 'CaptainsLog',
  storeName: 'journal_entries',
});

const summariesStore = localForage.createInstance({
  name: 'CaptainsLog',
  storeName: 'summaries',
});

interface StoredEntry extends Omit<JournalEntry, 'audioBlob'> {
  audioData?: string;
}

export const storage = {
  async saveEntry(entry: JournalEntry): Promise<void> {
    console.log('Saving entry, original blob size:', entry.audioBlob?.size || 'N/A');
    
    const storedEntry: StoredEntry = {
      ...entry,
      audioData: entry.audioBlob ? await blobToBase64(entry.audioBlob) : undefined,
    };
    delete (storedEntry as any).audioBlob;
    
    if (storedEntry.audioData) {
      console.log('Base64 audioData length:', storedEntry.audioData.length);
    }
    
    await localForage.setItem(entry.id, storedEntry);
    console.log('Entry saved to IndexedDB');
  },

  async getEntry(id: string): Promise<JournalEntry | null> {
    const storedEntry = await localForage.getItem<StoredEntry>(id);
    if (!storedEntry) return null;
    
    console.log('Retrieved stored entry, has audioData:', !!storedEntry.audioData);
    
    const audioBlob = storedEntry.audioData ? base64ToBlob(storedEntry.audioData) : undefined;
    
    if (audioBlob) {
      console.log('Converted audioBlob size:', audioBlob.size, 'type:', audioBlob.type);
    }
    
    return {
      ...storedEntry,
      audioBlob,
    };
  },

  async getAllEntries(): Promise<JournalEntry[]> {
    const entries: JournalEntry[] = [];
    await localForage.iterate<StoredEntry, void>((storedEntry) => {
      const entry: JournalEntry = {
        ...storedEntry,
        audioBlob: storedEntry.audioData ? base64ToBlob(storedEntry.audioData) : undefined,
      };
      entries.push(entry);
    });
    return entries.sort((a, b) => 
      new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    );
  },

  async deleteEntry(id: string): Promise<void> {
    await localForage.removeItem(id);
  },

  async getEntriesInRange(start: Date, end: Date): Promise<JournalEntry[]> {
    const allEntries = await this.getAllEntries();
    return allEntries.filter(entry => {
      const entryDate = new Date(entry.timestamp);
      return entryDate >= start && entryDate <= end;
    });
  },

  async saveSummary(summary: Summary): Promise<void> {
    await summariesStore.setItem(summary.id, summary);
  },

  async getSummary(id: string): Promise<Summary | null> {
    return await summariesStore.getItem<Summary>(id);
  },

  async getAllSummaries(): Promise<Summary[]> {
    const summaries: Summary[] = [];
    await summariesStore.iterate<Summary, void>((value) => {
      summaries.push(value);
    });
    return summaries;
  },
};