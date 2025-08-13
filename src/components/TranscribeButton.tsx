import { useState, useRef } from 'react';
import { Mic, Square } from 'lucide-react';
import { ChunkedAudioRecorder } from '../lib/chunkedRecorder';
import { TranscriptionService } from '../lib/transcription';
import type { TranscriptionResult } from '../lib/transcription';
import { AudioWaveform } from './AudioWaveform';

interface TranscribeButtonProps {
  onTranscriptionComplete: (transcript: string) => void;
  onProcessingStart: () => void;
}

export function TranscribeButton({ onTranscriptionComplete, onProcessingStart }: TranscribeButtonProps) {
  const [isRecording, setIsRecording] = useState(false);
  const [duration, setDuration] = useState(0);
  const [audioStream, setAudioStream] = useState<MediaStream | null>(null);
  
  const recorderRef = useRef<ChunkedAudioRecorder | null>(null);
  const transcriptionServiceRef = useRef(new TranscriptionService());
  const intervalRef = useRef<number | undefined>(undefined);
  const transcriptionResultsRef = useRef<TranscriptionResult[]>([]);
  const pendingTranscriptionsRef = useRef<Set<number>>(new Set());
  const isRecordingRef = useRef(false);

  const handleChunkReady = async (chunk: any) => {
    try {
      console.log(`[handleChunkReady] Processing chunk ${chunk.index}, size: ${chunk.blob.size} bytes`);
      
      // Track this as a pending transcription
      pendingTranscriptionsRef.current.add(chunk.index);
      console.log(`[handleChunkReady] Added to pending. Current pending:`, Array.from(pendingTranscriptionsRef.current));
      
      // Transcribe the chunk
      const result = await transcriptionServiceRef.current.transcribeAudio(
        chunk.blob,
        chunk.index
      );
      
      transcriptionResultsRef.current.push(result);
      console.log(`[handleChunkReady] Chunk ${chunk.index} transcribed. Total results:`, transcriptionResultsRef.current.length);
      
      // Remove from pending set
      pendingTranscriptionsRef.current.delete(chunk.index);
      console.log(`[handleChunkReady] Removed from pending. Remaining:`, Array.from(pendingTranscriptionsRef.current));
      
      // Check if this was the final chunk and all transcriptions are done
      if (!isRecordingRef.current && pendingTranscriptionsRef.current.size === 0) {
        console.log('[handleChunkReady] Recording stopped and no pending chunks. Finalizing...');
        finalizeTranscription();
      }
      
    } catch (error) {
      console.error('Failed to transcribe chunk:', error);
      pendingTranscriptionsRef.current.delete(chunk.index);
      
      // Check if this was the final chunk and all transcriptions are done
      if (!isRecordingRef.current && pendingTranscriptionsRef.current.size === 0) {
        finalizeTranscription();
      }
    }
  };

  const startRecording = async () => {
    try {
      console.log('Starting transcription recording...');
      
      // Reset state
      transcriptionResultsRef.current = [];
      pendingTranscriptionsRef.current.clear();

      // Set up chunked recorder
      recorderRef.current = new ChunkedAudioRecorder({
        chunkDuration: 20, // 20 seconds per chunk
        overlapDuration: 3, // 3 second overlap
        onChunkReady: handleChunkReady,
        onError: (error) => {
          console.error('Recording error:', error);
          alert(`Recording error: ${error.message}`);
          setIsRecording(false);
        }
      });

      await recorderRef.current.startRecording();
      
      // Get the audio stream for visualization
      const stream = recorderRef.current.getStream();
      setAudioStream(stream);
      
      setIsRecording(true);
      isRecordingRef.current = true;

      // Start duration timer
      intervalRef.current = window.setInterval(() => {
        setDuration(prev => prev + 1);
      }, 1000);

    } catch (error) {
      console.error('Failed to start recording:', error);
      alert('Could not access microphone. Please check permissions.');
    }
  };

  const finalizeTranscription = async () => {
    console.log('Finalizing transcription...');
    
    try {
      const finalText = transcriptionServiceRef.current.mergeOverlappingTranscriptions(
        transcriptionResultsRef.current
      );
      
      console.log('Final transcription completed:', finalText);
      
      // Call the completion callback with the final text
      onTranscriptionComplete(finalText);
      
    } catch (error) {
      console.error('Error finalizing transcription:', error);
      onTranscriptionComplete('Error completing transcription. Please try again.');
    } finally {
      recorderRef.current = null;
      transcriptionResultsRef.current = [];
      pendingTranscriptionsRef.current.clear();
    }
  };

  const stopRecording = async () => {
    console.log('Stopping transcription recording...');
    
    setIsRecording(false);
    isRecordingRef.current = false;
    setAudioStream(null);
    
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
    }
    setDuration(0);
    
    // Show processing state
    onProcessingStart();

    try {
      if (recorderRef.current) {
        await recorderRef.current.stopRecording();
      }

      // Check if there are pending transcriptions
      console.log('Pending transcriptions when stopping:', Array.from(pendingTranscriptionsRef.current));
      
      // Wait a moment for any chunks that are about to be processed
      setTimeout(async () => {
        console.log('Checking pending after delay:', Array.from(pendingTranscriptionsRef.current));
        if (pendingTranscriptionsRef.current.size === 0) {
          // No pending transcriptions, finalize immediately
          await finalizeTranscription();
        }
        // If there are pending transcriptions, they will finalize when complete
      }, 100);
      
    } catch (error) {
      console.error('Error stopping recording:', error);
      onTranscriptionComplete('Error completing transcription. Please try again.');
    }
  };

  return (
    <div className="transcribe-container">
      {!isRecording ? (
        <button
          onClick={startRecording}
          className="record-button"
          aria-label="Start recording"
        >
          <Mic size={48} strokeWidth={1.5} />
        </button>
      ) : (
        <div className="recording-active">
          <AudioWaveform stream={audioStream} isRecording={isRecording} />
          <div className="duration">{Math.floor(duration / 60)}:{(duration % 60).toString().padStart(2, '0')}</div>
          <button
            onClick={stopRecording}
            className="stop-button"
            aria-label="Stop recording"
          >
            <Square size={32} />
          </button>
        </div>
      )}
    </div>
  );
}