export interface JournalEntry {
  id: string;
  timestamp: Date;
  audioBlob?: Blob; // Optional - we might not store audio anymore
  transcript: string;
  isTranscribing?: boolean;
  transcriptionProgress?: number; // 0-100
  summary?: string;
  sentiment?: 'positive' | 'neutral' | 'negative';
  tags?: string[];
  actionItems?: string[];
}

export interface DateRange {
  start: Date;
  end: Date;
}

export interface Summary {
  id: string;
  dateRange: DateRange;
  content: string;
  entries: string[];
  actionItems: string[];
  overallSentiment?: 'positive' | 'neutral' | 'negative';
}