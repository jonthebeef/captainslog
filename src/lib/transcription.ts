import OpenAI from 'openai';

const openai = new OpenAI({
  apiKey: import.meta.env.VITE_OPENAI_API_KEY,
  dangerouslyAllowBrowser: true // Note: In production, use a backend proxy
});

export interface TranscriptionResult {
  text: string;
  chunkIndex: number;
  timestamp: number;
}

export class TranscriptionService {
  async transcribeAudio(audioBlob: Blob, chunkIndex: number): Promise<TranscriptionResult> {
    try {
      console.log(`Transcribing chunk ${chunkIndex}, size: ${audioBlob.size} bytes`);
      
      // Convert blob to File (required by OpenAI API)
      const audioFile = new File([audioBlob], `chunk_${chunkIndex}.webm`, {
        type: audioBlob.type
      });

      const transcription = await openai.audio.transcriptions.create({
        file: audioFile,
        model: 'whisper-1',
        language: 'en', // Can be made configurable
        prompt: 'Journal entry with natural speech.',
        response_format: 'text'
      });

      console.log(`Chunk ${chunkIndex} transcribed:`, transcription.substring(0, 100) + '...');

      // Filter out prompt contamination
      const cleanedText = this.cleanTranscription(transcription);

      return {
        text: cleanedText,
        chunkIndex,
        timestamp: Date.now()
      };
    } catch (error) {
      console.error(`Error transcribing chunk ${chunkIndex}:`, error);
      throw new Error(`Transcription failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  // Post-process overlapping chunks to remove duplicates
  mergeOverlappingTranscriptions(transcriptions: TranscriptionResult[]): string {
    if (transcriptions.length === 0) return '';
    if (transcriptions.length === 1) return transcriptions[0].text;

    // Sort by chunk index
    const sorted = [...transcriptions].sort((a, b) => a.chunkIndex - b.chunkIndex);
    
    let mergedText = sorted[0].text;

    for (let i = 1; i < sorted.length; i++) {
      const currentText = sorted[i].text;
      
      // Skip empty or very short transcriptions (likely artifacts)
      if (!currentText || currentText.trim().length < 10) {
        continue;
      }
      
      // Simple overlap detection - look for common ending/beginning phrases
      const overlapLength = this.findOverlap(mergedText, currentText);
      
      if (overlapLength > 0) {
        // Remove the overlapping part from the current text
        const newPart = currentText.substring(overlapLength);
        mergedText += newPart;
      } else {
        // No overlap found, just append with a space
        mergedText += ' ' + currentText;
      }
    }

    return mergedText.trim();
  }

  private cleanTranscription(text: string): string {
    // Remove prompt contamination and common Whisper artifacts
    const promptPhrases = [
      'Please transcribe accurately including natural speech patterns',
      'This is a personal journal entry',
      'Journal entry with natural speech',
      'Please transcribe',
      'transcribe accurately'
    ];
    
    let cleaned = text;
    
    // Remove prompt phrases (case insensitive)
    for (const phrase of promptPhrases) {
      const regex = new RegExp(phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
      cleaned = cleaned.replace(regex, '');
    }
    
    // Clean up extra whitespace and punctuation
    cleaned = cleaned.replace(/\s+/g, ' ').trim();
    cleaned = cleaned.replace(/^[.\s,]+|[.\s,]+$/g, ''); // Remove leading/trailing punctuation
    
    return cleaned;
  }

  private findOverlap(text1: string, text2: string): number {
    const words1 = text1.split(' ');
    const words2 = text2.split(' ');
    
    // Look for overlapping sequences of 3+ words
    const minOverlap = 3;
    let maxOverlap = 0;
    
    for (let i = minOverlap; i <= Math.min(words1.length, words2.length); i++) {
      const end1 = words1.slice(-i).join(' ').toLowerCase();
      const start2 = words2.slice(0, i).join(' ').toLowerCase();
      
      if (end1 === start2) {
        maxOverlap = end1.split(' ').length;
      }
    }
    
    return maxOverlap > 0 ? words2.slice(0, maxOverlap).join(' ').length : 0;
  }
}