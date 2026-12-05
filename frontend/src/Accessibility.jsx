import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

export function ErrorMessage({ children, id }) {
  const ref = useRef(null);
  useEffect(() => { if (children) ref.current?.focus(); }, [children]);
  return children ? <p ref={ref} id={id} className="validation-summary" role="alert" tabIndex={-1}>{children}</p> : null;
}

export function StatusMessage({ children }) {
  return <p className={children ? 'flash-banner' : 'visually-hidden'} role="status" aria-atomic="true">{children}</p>;
}

// Native modal dialogs provide background isolation and keyboard focus containment.
export function Modal({ labelledBy, onClose, className = '', children }) {
  const ref = useRef(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    const dialog = ref.current;
    const opener = document.activeElement;
    const overflow = document.body.style.overflow;
    dialog.showModal();
    document.body.style.overflow = 'hidden';
    (dialog.querySelector('[data-initial-focus]') || dialog.querySelector('input:not([type="hidden"])') || dialog.querySelector('h2') || dialog).focus();
    return () => {
      dialog.close();
      document.body.style.overflow = overflow;
      const target = opener?.isConnected && !opener.disabled ? opener : document.querySelector('main');
      target?.focus();
    };
  }, []);
  return createPortal(
    <dialog ref={ref} className={`modal-card ${className}`} aria-modal="true" aria-labelledby={labelledBy}
      onCancel={(event) => { event.preventDefault(); closeRef.current(); }}>
      {children}
    </dialog>, document.body
  );
}

export function AccessibleForm({ children, ...props }) {
  return <form {...props}
    onInvalidCapture={(event) => {
      event.target.setAttribute('aria-invalid', 'true');
    }}
    onInputCapture={(event) => {
      if (event.target.validity?.valid) {
        event.target.removeAttribute('aria-invalid');
      }
    }}>{children}</form>;
}

export function MediaPlayer({ src, video = {}, className = 'video-frame', label }) {
  const [captionsUrl, setCaptionsUrl] = useState('');
  const id = useId();
  useEffect(() => {
    if (!video.captionsVtt) { setCaptionsUrl(''); return undefined; }
    const url = URL.createObjectURL(new Blob([video.captionsVtt], { type: 'text/vtt' }));
    setCaptionsUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [video.captionsVtt]);
  return <div className="accessible-media">
    <video className={className} controls preload="metadata" aria-label={label || video.videoName || 'Creator video'}>
      <source src={src} type="video/mp4" />
      {captionsUrl ? <track key={captionsUrl} kind="captions" src={captionsUrl} srcLang={video.captionsLanguage || 'en'} label={`Captions (${video.captionsLanguage || 'en'})`} default /> : null}
      Your browser does not support video. <a href={src}>Open the video file</a>.
    </video>
    {video.transcript ? <details className="media-transcript"><summary>Video transcript</summary><div className="transcript-copy" id={id}>{video.transcript}</div></details> : null}
    {video.audioDescriptionUrl ? <p><a href={video.audioDescriptionUrl}>Watch the audio-described version</a></p> : null}
  </div>;
}
