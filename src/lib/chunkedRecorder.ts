export interface AudioChunk {
  blob: Blob;
  startTime: number;
  endTime: number;
  index: number;
}

export interface ChunkedRecorderConfig {
  chunkDuration: number; // seconds
  overlapDuration: number; // seconds
  onChunkReady: (chunk: AudioChunk) => void;
  onError: (error: Error) => void;
}

export class ChunkedAudioRecorder {
  private mediaRecorder: MediaRecorder | null = null;
  private stream: MediaStream | null = null;
  private config: ChunkedRecorderConfig;
  private chunks: Blob[] = [];
  private chunkIndex = 0;
  private recordingStartTime = 0;
  private chunkTimer: number | null = null;
  private isRecording = false;

  constructor(config: ChunkedRecorderConfig) {
    this.config = config;
  }

  async startRecording(): Promise<void> {
    try {
      console.log('Starting chunked recording...');
      
      // Get microphone access with simple constraints
      this.stream = await navigator.mediaDevices.getUserMedia({ 
        audio: true
      });
      
      console.log('Microphone stream obtained, tracks:', this.stream.getAudioTracks().length);

      // Create MediaRecorder with browser default (no explicit mime type)
      console.log('Creating MediaRecorder with default settings');
      this.mediaRecorder = new MediaRecorder(this.stream);

      this.chunks = [];
      this.chunkIndex = 0;
      this.recordingStartTime = Date.now();
      
      // Set up event handlers
      this.mediaRecorder.ondataavailable = (event) => {
        console.log('Chunked recorder data available:', event.data.size, 'bytes');
        if (event.data.size > 0) {
          this.chunks.push(event.data);
        } else {
          console.warn('Received empty data chunk');
        }
      };

      this.mediaRecorder.onstop = () => {
        this.processCurrentChunk();
      };

      this.mediaRecorder.onerror = (event: any) => {
        this.config.onError(new Error(`MediaRecorder error: ${event.error}`));
      };

      // Start recording with timeslice to ensure data is generated
      this.mediaRecorder.start(1000); // Generate data every second
      this.isRecording = true;
      
      // Schedule first chunk
      this.scheduleNextChunk();
      
      console.log('Chunked recording started successfully');
    } catch (error) {
      console.error('Failed to start chunked recording:', error);
      this.cleanup();
      throw error;
    }
  }

  async stopRecording(): Promise<void> {
    console.log('Stopping chunked recording...');
    
    this.isRecording = false;
    
    if (this.chunkTimer) {
      clearTimeout(this.chunkTimer);
      this.chunkTimer = null;
    }

    if (this.mediaRecorder && this.mediaRecorder.state === 'recording') {
      this.mediaRecorder.stop();
    } else {
      // Process any remaining chunks
      this.processCurrentChunk();
    }

    this.cleanup();
  }

  private scheduleNextChunk(): void {
    if (!this.isRecording) return;

    this.chunkTimer = window.setTimeout(() => {
      if (this.isRecording && this.mediaRecorder?.state === 'recording') {
        console.log(`Processing chunk ${this.chunkIndex} after ${this.config.chunkDuration} seconds`);
        console.log('Current chunks accumulated:', this.chunks.length);
        
        // Request any pending data before stopping
        this.mediaRecorder.requestData();
        
        // Give time for data to be flushed, then stop
        setTimeout(() => {
          if (this.mediaRecorder && this.mediaRecorder.state === 'recording') {
            this.mediaRecorder.stop();
            
            // Restart recording for next chunk (with overlap)
            setTimeout(() => {
              if (this.isRecording) {
                this.startNextChunk();
              }
            }, 100);
          }
        }, 500); // Wait 500ms for data to flush
      }
    }, this.config.chunkDuration * 1000);
  }

  private async startNextChunk(): Promise<void> {
    if (!this.isRecording || !this.stream) return;

    try {
      // Create new MediaRecorder for next chunk with default settings
      this.mediaRecorder = new MediaRecorder(this.stream);

      this.chunks = [];

      this.mediaRecorder.ondataavailable = (event) => {
        console.log('Next chunk data available:', event.data.size, 'bytes');
        if (event.data.size > 0) {
          this.chunks.push(event.data);
        }
      };

      this.mediaRecorder.onstop = () => {
        this.processCurrentChunk();
      };

      this.mediaRecorder.start(1000); // Generate data every second
      this.scheduleNextChunk();
      
    } catch (error) {
      console.error('Failed to start next chunk:', error);
      this.config.onError(new Error(`Failed to start next chunk: ${error}`));
    }
  }

  private processCurrentChunk(): void {
    console.log(`Processing chunk ${this.chunkIndex}, chunks array length: ${this.chunks.length}`);
    
    if (this.chunks.length === 0) {
      console.warn('No audio data in chunk');
      return;
    }

    // Log individual chunk sizes
    this.chunks.forEach((chunk, i) => {
      console.log(`  Sub-chunk ${i}: ${chunk.size} bytes, type: ${chunk.type}`);
    });

    const currentTime = Date.now();
    const chunkBlob = new Blob(this.chunks, { type: 'audio/webm' });
    
    // Only process chunks that are large enough to be valid audio files
    // Small chunks (< 50KB) are likely incomplete and will cause API errors
    if (chunkBlob.size < 50000) {
      console.warn(`Skipping chunk ${this.chunkIndex} - too small (${chunkBlob.size} bytes)`);
      this.chunkIndex++;
      return;
    }
    
    const chunk: AudioChunk = {
      blob: chunkBlob,
      startTime: this.recordingStartTime + (this.chunkIndex * (this.config.chunkDuration - this.config.overlapDuration) * 1000),
      endTime: currentTime,
      index: this.chunkIndex
    };

    console.log(`Chunk ${this.chunkIndex} ready: ${chunkBlob.size} bytes, type: ${chunkBlob.type}`);
    
    this.config.onChunkReady(chunk);
    this.chunkIndex++;
  }

  private cleanup(): void {
    if (this.chunkTimer) {
      clearTimeout(this.chunkTimer);
      this.chunkTimer = null;
    }

    if (this.stream) {
      this.stream.getTracks().forEach(track => track.stop());
      this.stream = null;
    }

    this.mediaRecorder = null;
    this.chunks = [];
    this.isRecording = false;
  }

  isCurrentlyRecording(): boolean {
    return this.isRecording;
  }
  
  getStream(): MediaStream | null {
    return this.stream;
  }
}