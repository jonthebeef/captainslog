import { useState } from 'react';
import { TranscribeButton } from './components/TranscribeButton';
import './App.css';

function App() {
  const [currentTranscript, setCurrentTranscript] = useState<string>('');
  const [viewMode, setViewMode] = useState<'recording' | 'processing' | 'transcript'>('recording');

  const handleTranscriptionComplete = (transcript: string) => {
    setCurrentTranscript(transcript);
    setViewMode('transcript');
  };

  const handleProcessingStart = () => {
    setViewMode('processing');
  };

  const handleNewRecording = () => {
    setCurrentTranscript('');
    setViewMode('recording');
  };

  return (
    <div className="app">
      <header className="app-header">
        <h1>CAPTAIN'S LOG</h1>
        <p className="tagline">Voice Transcription</p>
      </header>

      <main className="app-main">
        {viewMode === 'recording' && (
          <TranscribeButton 
            onTranscriptionComplete={handleTranscriptionComplete}
            onProcessingStart={handleProcessingStart}
          />
        )}
        
        {viewMode === 'processing' && (
          <div className="processing-container">
            <div className="processing-spinner" />
            <div className="processing-text">Processing your recording...</div>
          </div>
        )}
        
        {viewMode === 'transcript' && (
          <div className="transcript-view">
            <div className="transcript-text">
              {currentTranscript}
            </div>
            <button 
              className="new-recording-button"
              onClick={handleNewRecording}
              aria-label="Start new recording"
            >
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M12 5v14M5 12h14" />
              </svg>
            </button>
          </div>
        )}
      </main>
    </div>
  );
}

export default App
