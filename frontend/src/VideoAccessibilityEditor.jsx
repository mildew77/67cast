import { useId, useState } from 'react';
import { AccessibleForm, ErrorMessage, StatusMessage } from './Accessibility';
import { updateVideoMetadata } from './api';

export default function VideoAccessibilityEditor({ video, onSaved }) {
  const id = useId();
  const [form, setForm] = useState({
    captionsVtt: video.captionsVtt || '', captionsLanguage: video.captionsLanguage || 'en',
    transcript: video.transcript || '', audioDescriptionUrl: video.audioDescriptionUrl || ''
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  async function save(event) {
    event.preventDefault(); setError(''); setStatus('');
    if (form.captionsVtt && !form.captionsVtt.replace(/^\uFEFF/, '').startsWith('WEBVTT')) {
      setError('Captions must start with WEBVTT and contain timed captions.'); return;
    }
    setBusy(true);
    try {
      const result = await updateVideoMetadata(video.videoId, { videoName: video.videoName, ...form });
      onSaved(result.uploadedVideo);
      setStatus('Video accessibility details saved.');
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }
  return <details className="video-accessibility-editor">
    <summary>Accessibility details for {video.videoName}</summary>
    <AccessibleForm className="stack-form" onSubmit={save}>
      <p className="support-copy" id={`${id}-help`}>Provide synchronized captions for speech and important sounds. Include speakers, dialogue, and meaningful visual information in the transcript. If visuals are not explained in the main audio, link an audio-described version. Review these before publishing.</p>
      <label htmlFor={`${id}-captions`}>Captions (WebVTT text)</label>
      <textarea id={`${id}-captions`} rows={7} maxLength={100000} value={form.captionsVtt} aria-describedby={`${id}-help ${id}-error`} aria-invalid={error.startsWith("Captions") || undefined}
        onChange={(e) => setForm({ ...form, captionsVtt: e.target.value })} />
      <label htmlFor={`${id}-language`}>Caption language code</label>
      <input id={`${id}-language`} value={form.captionsLanguage} required pattern="[a-zA-Z]{2,8}(-[a-zA-Z0-9]{1,8})*" maxLength={35} aria-describedby={`${id}-language-help`}
        onChange={(e) => setForm({ ...form, captionsLanguage: e.target.value })} />
      <p id={`${id}-language-help`} className="support-copy compact-copy">For example, en for English or es for Spanish.</p>
      <label htmlFor={`${id}-transcript`}>Descriptive transcript</label>
      <textarea id={`${id}-transcript`} rows={7} maxLength={100000} value={form.transcript}
        onChange={(e) => setForm({ ...form, transcript: e.target.value })} />
      <label htmlFor={`${id}-description`}>Audio-described video URL (HTTPS)</label>
      <input id={`${id}-description`} type="url" pattern="https://.*" maxLength={2048} value={form.audioDescriptionUrl}
        onChange={(e) => setForm({ ...form, audioDescriptionUrl: e.target.value })} />
      <ErrorMessage id={`${id}-error`}>{error}</ErrorMessage>
      <StatusMessage>{busy ? 'Saving video accessibility details...' : status}</StatusMessage>
      <button className="button button-primary" disabled={busy} type="submit">Save accessibility details</button>
    </AccessibleForm>
  </details>;
}
