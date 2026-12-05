import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getLatestPublicVideos } from './api';

function Thumbnail({ src }) {
  const [failed, setFailed] = useState(false);
  return <div className="public-video-thumbnail latest-video-thumbnail">
    {src && !failed ? <img src={src} alt="" loading="lazy" decoding="async" width="640" height="360" onError={() => setFailed(true)} />
      : <span className="latest-video-placeholder" aria-hidden="true">▶</span>}
  </div>;
}

export default function LatestPublicVideos() {
  const [videos, setVideos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError('');
    getLatestPublicVideos(controller.signal)
      .then((result) => { if (!controller.signal.aborted) setVideos(result.videos || []); })
      .catch(() => { if (!controller.signal.aborted) setError('The latest videos could not be loaded. Please try again.'); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [attempt]);
  return <section className="latest-public-videos" aria-labelledby="latest-videos-title">
    <div className="page-header">
      <div className="eyebrow">Discover creators</div>
      <h2 id="latest-videos-title">Latest public videos</h2>
      <p className="support-copy">Watch the newest videos published by the 67cast community.</p>
    </div>
    <p role="status" className={loading ? 'support-copy' : 'visually-hidden'} aria-atomic="true">
      {loading ? 'Loading latest public videos...' : !error ? `${videos.length} public videos available.` : ''}
    </p>
    {error ? <div className="flash-banner">
      <p role="alert">{error}</p>
      <button className="button button-secondary" type="button" onClick={() => setAttempt((value) => value + 1)}>Try again</button>
    </div> : !loading && !videos.length ? <p className="support-copy">No public videos yet. Check back soon for new videos from our creators.</p> : !loading ? <div className="public-video-grid">
      {videos.map((video) => {
        const date = new Date(video.datePublished);
        const hasDate = video.datePublished && !Number.isNaN(date.valueOf());
        const creatorPath = `/@${encodeURIComponent(video.pageHandle)}`;
        return <article className="info-card public-video-card latest-video-card" key={video.videoId}>
          <Link className="public-video-link" to={`${creatorPath}/${encodeURIComponent(video.videoId)}`}>
            <Thumbnail key={video.thumbnailUrl} src={video.thumbnailUrl} />
            <h3>{video.videoName || 'Untitled video'}</h3>
            <span className="latest-watch-link">Watch video<span className="visually-hidden">: {video.videoName || 'Untitled video'}</span> <span aria-hidden="true">→</span></span>
          </Link>
          <div className="latest-video-meta">
            <Link className="latest-creator-link" to={creatorPath}>{video.creatorName || '67cast Creator'} <span>@{video.pageHandle}</span></Link>
            {hasDate ? <p className="support-copy compact-copy">Published <time dateTime={video.datePublished}>{date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })}</time></p> : null}
          </div>
        </article>;
      })}
    </div> : null}
  </section>;
}
