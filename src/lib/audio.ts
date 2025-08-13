export class AudioRecorder {
  private mediaRecorder: MediaRecorder | null = null;
  private chunks: Blob[] = [];
  private stream: MediaStream | null = null;

  async startRecording(): Promise<void> {
    try {
      // Clean up any existing recording first
      if (this.stream) {
        this.stream.getTracks().forEach(track => track.stop());
        this.stream = null;
      }
      if (this.mediaRecorder) {
        this.mediaRecorder = null;
      }

      // Get microphone access with simpler constraints
      console.log('Requesting microphone access...');
      this.stream = await navigator.mediaDevices.getUserMedia({ 
        audio: true  // Use simple audio constraint
      });
      
      console.log('Microphone access granted, stream active:', this.stream.active);
      console.log('Audio tracks:', this.stream.getAudioTracks().length);
      
      // Create MediaRecorder with no options first (use browser default)
      console.log('Creating MediaRecorder...');
      this.mediaRecorder = new MediaRecorder(this.stream);
      this.chunks = [];

      // Set up event handlers
      this.mediaRecorder.ondataavailable = (event) => {
        console.log('Data available event, size:', event.data.size, 'type:', event.data.type);
        // Always push data, even if size is 0 (some browsers report 0 but have data)
        this.chunks.push(event.data);
      };

      this.mediaRecorder.onerror = (event: any) => {
        console.error('MediaRecorder error:', event);
      };
      
      this.mediaRecorder.onstart = () => {
        console.log('MediaRecorder onstart fired, state:', this.mediaRecorder?.state);
      };
      
      this.mediaRecorder.onstop = () => {
        console.log('MediaRecorder onstop fired');
      };

      // Start recording with a longer timeslice to ensure data collection
      console.log('Starting recording with 1000ms timeslice...');
      this.mediaRecorder.start(1000);
      
      // Wait a bit longer to verify
      await new Promise((resolve) => setTimeout(resolve, 200));
      
      console.log('Final recorder state:', this.mediaRecorder.state);
      console.log('Stream still active:', this.stream.active);
      
      if (this.mediaRecorder.state !== 'recording') {
        throw new Error(`Failed to start recording. State: ${this.mediaRecorder.state}`);
      }
      
      console.log('Recording successfully started and verified');
    } catch (error) {
      console.error('Error starting recording:', error);
      if (this.stream) {
        this.stream.getTracks().forEach(track => track.stop());
        this.stream = null;
      }
      throw error;
    }
  }

  async stopRecording(): Promise<Blob> {
    return new Promise((resolve, reject) => {
      if (!this.mediaRecorder) {
        reject(new Error('No recording in progress'));
        return;
      }

      console.log('Stopping recording, state:', this.mediaRecorder.state);
      console.log('Chunks collected before stop:', this.chunks.length);

      // Clear any existing onstop handler
      this.mediaRecorder.onstop = null;

      // Set up new stop handler
      const handleStop = () => {
        console.log('Recording stopped, final chunks:', this.chunks.length);
        
        // Log details about each chunk
        this.chunks.forEach((chunk, index) => {
          console.log(`Chunk ${index}: size=${chunk.size}, type=${chunk.type}`);
        });
        
        // Get the mime type from the first chunk if available
        const mimeType = this.chunks.length > 0 && this.chunks[0].type 
          ? this.chunks[0].type 
          : 'audio/webm';
        
        // Create blob from chunks
        const blob = new Blob(this.chunks, { type: mimeType });
        console.log('Created blob, size:', blob.size, 'type:', mimeType);
        
        // Test if the blob has actual data by trying to read it
        if (blob.size > 0) {
          console.log('Blob has data, testing conversion...');
          blob.arrayBuffer().then(buffer => {
            console.log('ArrayBuffer size:', buffer.byteLength);
          }).catch(err => {
            console.error('Failed to read blob as ArrayBuffer:', err);
          });
        }
        
        // Clean up
        const resultBlob = blob;
        this.chunks = [];
        if (this.stream) {
          this.stream.getTracks().forEach(track => track.stop());
          this.stream = null;
        }
        this.mediaRecorder = null;
        
        resolve(resultBlob);
      };

      this.mediaRecorder.onstop = handleStop;

      // Stop the recorder
      if (this.mediaRecorder.state === 'recording') {
        // Just stop directly - data will be available in the onstop event
        this.mediaRecorder.stop();
      } else if (this.mediaRecorder.state === 'paused') {
        this.mediaRecorder.resume();
        setTimeout(() => {
          if (this.mediaRecorder) {
            this.mediaRecorder.stop();
          }
        }, 100);
      } else {
        console.warn('MediaRecorder in unexpected state:', this.mediaRecorder.state);
        // Still try to return what we have
        handleStop();
      }
    });
  }

  isRecording(): boolean {
    return this.mediaRecorder?.state === 'recording';
  }
}

export function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

export function base64ToBlob(base64: string): Blob {
  const [metadata, data] = base64.split(',');
  const mime = metadata.match(/:(.*?);/)?.[1] || 'audio/webm';
  const binary = atob(data);
  const array = new Uint8Array(binary.length);
  
  for (let i = 0; i < binary.length; i++) {
    array[i] = binary.charCodeAt(i);
  }
  
  return new Blob([array], { type: mime });
}