import { useState } from 'react';
import { Play, Pause, Trash2, Calendar, Hash } from 'lucide-react';
import { format } from 'date-fns';
import type { JournalEntry } from '../types';
import { storage } from '../lib/storage';

interface EntryListProps {
  entries: JournalEntry[];
  onEntriesChange: () => void;
}

export function EntryList({ entries, onEntriesChange }: EntryListProps) {
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [audioElements] = useState<Map<string, HTMLAudioElement>>(new Map());

  const playAudio = (entry: JournalEntry) => {
    console.log('PlayAudio called for entry:', entry.id);
    console.log('AudioBlob exists:', !!entry.audioBlob);
    console.log('AudioBlob size:', entry.audioBlob?.size || 'N/A');
    
    if (!entry.audioBlob) {
      console.warn('No audio blob for entry:', entry.id);
      return;
    }

    if (entry.audioBlob.size === 0) {
      console.warn('Audio blob is empty for entry:', entry.id);
      alert('This recording is empty and cannot be played.');
      return;
    }

    const audioUrl = URL.createObjectURL(entry.audioBlob);
    console.log('Created audio URL:', audioUrl);
    
    let audio = audioElements.get(entry.id);
    
    if (!audio) {
      audio = new Audio(audioUrl);
      audioElements.set(entry.id, audio);
      
      audio.onended = () => {
        console.log('Audio playback ended');
        setPlayingId(null);
      };
      
      audio.onerror = (error) => {
        console.error('Audio playback error:', error);
        alert('Failed to play audio. The recording may be corrupted.');
      };
      
      audio.onloadstart = () => {
        console.log('Audio loading started');
      };
      
      audio.oncanplay = () => {
        console.log('Audio can play, duration:', audio?.duration);
      };
    }

    if (playingId === entry.id) {
      console.log('Pausing audio');
      audio.pause();
      setPlayingId(null);
    } else {
      if (playingId) {
        audioElements.get(playingId)?.pause();
      }
      console.log('Starting audio playback');
      audio.play().catch(error => {
        console.error('Play failed:', error);
        alert('Failed to play audio: ' + error.message);
      });
      setPlayingId(entry.id);
    }
  };

  const deleteEntry = async (id: string) => {
    if (confirm('Are you sure you want to delete this entry?')) {
      await storage.deleteEntry(id);
      
      const audio = audioElements.get(id);
      if (audio) {
        audio.pause();
        audioElements.delete(id);
      }
      
      if (playingId === id) {
        setPlayingId(null);
      }
      
      onEntriesChange();
    }
  };

  const updateTranscript = async (id: string, transcript: string) => {
    const entry = await storage.getEntry(id);
    if (entry) {
      entry.transcript = transcript;
      await storage.saveEntry(entry);
      onEntriesChange();
    }
  };

  if (entries.length === 0) {
    return (
      <div className="empty-state">
        <p>No journal entries yet.</p>
        <p>Press the record button to start your first entry.</p>
      </div>
    );
  }

  return (
    <div className="entry-list">
      {entries.map((entry) => (
        <div key={entry.id} className="entry-card">
          <div className="entry-header">
            <div className="entry-time">
              <Calendar size={16} />
              <time>{format(new Date(entry.timestamp), 'PPP p')}</time>
            </div>
            <div className="entry-actions">
              {entry.audioBlob && (
                <button
                  onClick={() => playAudio(entry)}
                  className="icon-button"
                  aria-label={playingId === entry.id ? 'Pause' : 'Play'}
                >
                  {playingId === entry.id ? (
                    <Pause size={18} />
                  ) : (
                    <Play size={18} />
                  )}
                </button>
              )}
              <button
                onClick={() => deleteEntry(entry.id)}
                className="icon-button delete"
                aria-label="Delete entry"
              >
                <Trash2 size={18} />
              </button>
            </div>
          </div>
          
          <div className="entry-content">
            {entry.isTranscribing ? (
              <div className="transcription-progress">
                <div className="progress-bar">
                  <div 
                    className="progress-fill" 
                    style={{ width: `${entry.transcriptionProgress || 0}%` }}
                  />
                </div>
                <div className="progress-text">
                  Transcribing... {entry.transcriptionProgress || 0}%
                </div>
                <div className="partial-transcript">
                  {entry.transcript}
                </div>
              </div>
            ) : (
              <textarea
                className="transcript-editor"
                value={entry.transcript}
                onChange={(e) => updateTranscript(entry.id, e.target.value)}
                placeholder={entry.transcript ? "" : "Transcript will appear here..."}
                rows={Math.max(3, Math.ceil(entry.transcript.length / 80))}
              />
            )}
          </div>

          {entry.tags && entry.tags.length > 0 && (
            <div className="entry-tags">
              {entry.tags.map((tag) => (
                <span key={tag} className="tag">
                  <Hash size={12} />
                  {tag}
                </span>
              ))}
            </div>
          )}

          {entry.sentiment && (
            <div className={`sentiment sentiment-${entry.sentiment}`}>
              {entry.sentiment}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}