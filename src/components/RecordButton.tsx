import { useState, useEffect, useRef } from 'react';
import { Mic, Square, Loader2 } from 'lucide-react';
import { AudioRecorder, formatDuration } from '../lib/audio';
import { storage } from '../lib/storage';
import type { JournalEntry } from '../types';

interface RecordButtonProps {
  onNewEntry: (entry: JournalEntry) => void;
}

export function RecordButton({ onNewEntry }: RecordButtonProps) {
  const [isRecording, setIsRecording] = useState(false);
  const [duration, setDuration] = useState(0);
  const [isProcessing, setIsProcessing] = useState(false);
  const getRecorder = useRef<AudioRecorder | undefined>(undefined);
  const intervalRef = useRef<number | undefined>(undefined);

  // Lazy initialization of the AudioRecorder
  if (!getRecorder.current) {
    getRecorder.current = new AudioRecorder();
  }
  const recorder = getRecorder.current;

  useEffect(() => {
    if (isRecording) {
      intervalRef.current = window.setInterval(() => {
        setDuration(prev => prev + 1);
      }, 1000);
    } else {
      if (intervalRef.current) {
        window.clearInterval(intervalRef.current);
      }
      setDuration(0);
    }

    return () => {
      if (intervalRef.current) {
        window.clearInterval(intervalRef.current);
      }
    };
  }, [isRecording]);

  const startRecording = async () => {
    try {
      console.log('Starting recording...');
      await recorder.startRecording();
      setIsRecording(true);
      console.log('Recording started, UI updated');
    } catch (error) {
      console.error('Failed to start recording:', error);
      alert('Could not access microphone. Please check permissions.');
    }
  };

  const stopRecording = async () => {
    console.log('Stop button clicked');
    setIsProcessing(true);
    setIsRecording(false); // Update UI immediately
    
    // Add a timeout to prevent infinite processing state
    const timeoutId = setTimeout(() => {
      setIsProcessing(false);
      console.error('Recording save timeout - took too long');
    }, 10000); // 10 second timeout
    
    try {
      console.log('Calling recorder.stopRecording()...');
      const audioBlob = await recorder.stopRecording();
      console.log('Audio blob created, size:', audioBlob.size);

      // Don't throw error for empty recordings, just log it
      if (audioBlob.size === 0) {
        console.warn('Warning: Recording is empty (0 bytes)');
      }

      const entry: JournalEntry = {
        id: crypto.randomUUID(),
        timestamp: new Date(),
        audioBlob,
        transcript: '',
      };

      console.log('Saving entry to storage...');
      await storage.saveEntry(entry);
      console.log('Entry saved, updating UI...');
      onNewEntry(entry);
      console.log('Entry saved successfully');
    } catch (error) {
      console.error('Failed to stop recording:', error);
      alert(`Failed to save recording: ${error instanceof Error ? error.message : 'Unknown error'}`);
    } finally {
      clearTimeout(timeoutId);
      setIsProcessing(false);
    }
  };

  return (
    <div className="record-container">
      {!isRecording ? (
        <button
          onClick={startRecording}
          disabled={isProcessing}
          className="record-button"
          aria-label="Start recording"
        >
          {isProcessing ? (
            <Loader2 className="animate-spin" size={32} />
          ) : (
            <Mic size={32} />
          )}
        </button>
      ) : (
        <div className="recording-active">
          <button
            onClick={stopRecording}
            className="stop-button"
            aria-label="Stop recording"
          >
            <Square size={24} />
          </button>
          <div className="duration">{formatDuration(duration)}</div>
          <div className="pulse-indicator" />
        </div>
      )}
    </div>
  );
}