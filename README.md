# Captain's Log

A privacy-focused voice journaling web application that allows you to record your thoughts and have them automatically transcribed and analyzed.

## Features

### Current (MVP)
- **Voice Recording**: Record journal entries using your device's microphone
- **Local Storage**: All data stored locally in IndexedDB - completely private
- **Playback**: Listen to your recorded entries
- **Manual Transcription**: Edit and add notes to your entries
- **Time-based Organization**: Entries automatically timestamped and sorted

### Planned Features
- **AI Transcription**: Automatic speech-to-text using Whisper
- **Smart Summaries**: AI-powered summarization of entries
- **Sentiment Analysis**: Track your mood over time
- **Time-Range Analysis**: Summarize entries across date ranges
- **Action Items**: Automatic extraction of tasks and todos
- **Tags & Categories**: Organize entries by personal/professional
- **End-to-End Encryption**: Optional encrypted cloud backup
- **Export Options**: Download your journal in various formats

## Tech Stack
- **Frontend**: React + TypeScript
- **Build Tool**: Vite
- **Storage**: IndexedDB via LocalForage
- **Audio**: Web Audio API + MediaRecorder
- **Styling**: Custom CSS with responsive design

## Privacy First
- All data stored locally on your device
- No server-side storage or tracking
- Optional AI features use your own API keys
- Zero-knowledge architecture for any future cloud features

## Development

```bash
# Install dependencies
npm install

# Run development server
npm run dev

# Build for production
npm run build

# Preview production build
npm run preview
```

## Browser Requirements
- Modern browser with MediaRecorder API support
- Microphone permissions for recording

## License
MIT