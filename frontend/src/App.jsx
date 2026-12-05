import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, NavLink, Navigate, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom';
import LatestPublicVideos from './LatestPublicVideos';
import VideoAccessibilityEditor from './VideoAccessibilityEditor';
import { AccessibleForm, ErrorMessage, MediaPlayer, Modal, StatusMessage } from './Accessibility';
import { completeDashboardVideoUpload, completePasswordReset, completeProfileImageUpload, completeThumbnailUpload, deleteVideo, getAuthState, getDashboard, getLoginPage, getPublicCreatorPage, getPublicVideoPage, getRegistrationPage, loginUser, logoutUser, prepareDashboardVideoUpload, prepareProfileImageUpload, prepareThumbnailUpload, registerUser, requestPasswordReset, updateDashboardProfile, updateVideoMetadata, updateVideoPublishStatus, verifyUser } from './api';

function CopyIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <rect x="9" y="9" width="10" height="10" rx="2" />
      <path d="M6 15H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v1" />
    </svg>
  );
}

function TextIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 6h14a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-8l-4 3v-3H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2Z" />
      <path d="M8 10h8M8 13h5" />
    </svg>
  );
}

function EmailIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="m4 7 8 6 8-6" />
    </svg>
  );
}

function FacebookIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor">
      <path d="M13.5 21v-7.1h2.4l.4-2.8h-2.8V9.3c0-.8.2-1.4 1.4-1.4h1.5V5.4c-.3 0-1.1-.1-2.2-.1-2.2 0-3.7 1.3-3.7 3.9v2h-2.5v2.8h2.5V21h3Z" />
    </svg>
  );
}

function XIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor">
      <path d="M17.8 3H21l-7 8 8.2 10H16l-4.9-6-5.2 6H2.7l7.5-8.6L2.4 3h6.4l4.4 5.5L17.8 3Zm-1.1 16h1.8L7.4 4.9H5.5L16.7 19Z" />
    </svg>
  );
}

function LinkedInIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor">
      <path d="M6.4 8.3a1.8 1.8 0 1 1 0-3.6 1.8 1.8 0 0 1 0 3.6ZM8 9.7H4.8V20H8V9.7Zm5.1 0H10v10.2h3.1v-5.1c0-1.3.3-2.6 1.9-2.6s1.7 1.5 1.7 2.7V20H20v-5.8c0-2.9-.6-5.1-4-5.1-1.6 0-2.6.9-3 1.7h-.1V9.7Z" />
    </svg>
  );
}

function SmsIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <rect x="7" y="2.5" width="10" height="19" rx="2.5" />
      <path d="M10 5.5h4" />
      <path d="M9.5 9.5h5" />
      <path d="M9.5 12.5h5" />
      <circle cx="12" cy="17.5" r="0.8" fill="currentColor" stroke="none" />
    </svg>
  );
}

function ShareAction({ as: Component = 'button', icon, label, className = 'button button-secondary share-action', children, ...props }) {
  return (
    <Component className={className} aria-label={label} {...props}>
      <span className="share-action-icon" aria-hidden="true">{icon}</span>
      <span>{label}</span>
    </Component>
  );
}

function getDisplayInitials(name) {
  return (name || '67cast')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('') || '67';
}

function App() {
  const navigate = useNavigate();
  const [authState, setAuthState] = useState({ isAuthenticated: false, user: null });
  const [authResolved, setAuthResolved] = useState(false);
  const location = useLocation();
  const previousPath = useRef(location.pathname);
  const [logoutError, setLogoutError] = useState('');

  useLayoutEffect(() => {
    const main = document.getElementById('main-content');
    const updateTitle = () => {
      document.title = `${main.querySelector('h1')?.textContent || '67cast'} | 67cast`;
    };
    updateTitle();
    const observer = new MutationObserver(updateTitle);
    observer.observe(main, { childList: true, subtree: true, characterData: true });
    if (previousPath.current !== location.pathname) {
      main.focus();
      window.scrollTo(0, 0);
      previousPath.current = location.pathname;
    }
    return () => observer.disconnect();
  }, [location.pathname]);

  useEffect(() => {
    getAuthState()
      .then((state) => {
        setAuthState(state);
        setAuthResolved(true);
      })
      .catch(() => {
        setAuthState({ isAuthenticated: false, user: null });
        setAuthResolved(true);
      });
  }, []);

  async function handleLogout() {
    try {
      await logoutUser();
      setAuthState({ isAuthenticated: false, user: null });
      navigate('/login');
    } catch { setLogoutError('Could not log out. Please try again.'); }
  }

  return (
    <div className="site-shell">
      <a className="skip-link" href="#main-content">Skip to main content</a>
      <header className="topbar">
        <Link className="brand-mark" to="/">
          <span className="brand-white">67</span>
          <span className="brand-orange">cast</span>
        </Link>
        <nav className="topnav" aria-label="Main navigation">
          {authState.isAuthenticated ? (
            <>
              <NavLink to="/">Home</NavLink>
              <NavLink to="/dashboard">Dashboard</NavLink>
              <button className="topnav-link topnav-logout" type="button" onClick={handleLogout}>
                Log out
              </button>
            </>
          ) : (
            <>
              <NavLink to="/">Home</NavLink>
              <NavLink to="/signup">Post Your Videos</NavLink>
              <NavLink to="/login">Login</NavLink>
            </>
          )}
        </nav>
      </header>

      <main id="main-content" className="page-frame" tabIndex={-1}>
        <ErrorMessage>{logoutError}</ErrorMessage>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/signup" element={<SignupPage onRegistered={() => {}} />} />
          <Route path="/login" element={<LoginPage onLoggedIn={setAuthState} />} />
          <Route path="/verify" element={<VerifyPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage onLoggedIn={setAuthState} />} />
          <Route path="/:pageHandle/:videoId" element={<PublicVideoPage />} />
          <Route path="/:pageHandle" element={<PublicCreatorPage />} />
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute isAuthenticated={authState.isAuthenticated} isReady={authResolved}>
                <DashboardPage authState={authState} />
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </main>
    </div>
  );
}

function HomePage() {
  return (
    <>
      <section className="hero-panel hero-grid">
        <div className="hero-copy">
          <div className="eyebrow">67cast.com</div>
          <h1>Upload high-converting videos and capture lead data before viewers unlock the next step.</h1>
          <p className="lead-copy">
            67cast is a video-first lead capture platform built for creators, closers, and performance-driven funnels.
          </p>
          <p className="support-copy">
            Gate premium content, collect verified contact details, and turn every video view into a measurable pipeline event with secure backend delivery and creator access controls.
          </p>
          <div className="hero-actions">
            <Link className="button button-primary" to="/signup">
              Sign Up To Post Your Videos
            </Link>
            <Link className="button button-secondary" to="/login">
              Creator login
            </Link>
          </div>
        </div>

        <aside className="video-preview-card">
          <div className="preview-label">Lead unlock preview</div>
          <div className="video-stage">
            <div className="play-orb" aria-hidden="true">▶</div>
            <div className="unlock-overlay">
              <div className="unlock-badge">Video Unlock Overlay</div>
              <h2>Unlock this offer</h2>
              <p>Collect email or phone data before the viewer reaches your CTA.</p>
              <Link className="button button-primary" to="/signup">Try video lead capture</Link>
            </div>
          </div>
          <div className="timeline-shell">
            <div className="timeline-progress"></div>
          </div>
        </aside>
      </section>

      <LatestPublicVideos />

      <section className="info-grid">
        <article className="info-card">
          <h2>Lead capture built into the view</h2>
          <p>
            Collect names, emails, phone numbers, and verification status directly through your gated video funnel instead of sending traffic to disconnected forms.
          </p>
        </article>
        <article className="info-card">
          <h2>Premium video delivery</h2>
          <p>
            Stream protected content with AWS-backed delivery, signed access, and creator dashboards designed to keep the experience clean, fast, and conversion-focused.
          </p>
        </article>
        <article className="info-card">
          <h2>High-performance funnel control</h2>
          <p>
            Manage uploads, control access, and create urgency with a visual system that keeps attention on your CTA instead of burying the action.
          </p>
        </article>
      </section>
    </>
  );
}

function PublicCreatorPage() {
  const { pageHandle: rawPageHandle = '' } = useParams();
  const pageHandle = rawPageHandle.startsWith('@') ? rawPageHandle.slice(1) : '';
  const [page, setPage] = useState(null);
  const [error, setError] = useState('');
  const [notFound, setNotFound] = useState(false);
  const [visibleVideoCount, setVisibleVideoCount] = useState(6);
  const feedRef = useRef(null);
  const previousVideoCount = useRef(6);
  useEffect(() => {
    if (visibleVideoCount > previousVideoCount.current) {
      feedRef.current?.querySelectorAll('.public-video-link')[previousVideoCount.current]?.focus();
    }
    previousVideoCount.current = visibleVideoCount;
  }, [visibleVideoCount]);
  const [shareVideo, setShareVideo] = useState(null);
  const [shareError, setShareError] = useState('');

  useEffect(() => {
    if (!pageHandle) {
      setNotFound(true);
      return;
    }

    setError('');
    setNotFound(false);
    setVisibleVideoCount(6);

    getPublicCreatorPage(pageHandle)
      .then((payload) => {
        if (!payload) {
          setPage(null);
          setNotFound(true);
          return;
        }

        setPage(payload);
      })
      .catch((err) => {
        setError(err.message);
      });
  }, [pageHandle]);

  function formatDate(value) {
    if (!value) {
      return 'Recently published';
    }

    return new Date(value).toLocaleDateString();
  }

  function buildShareUrl(video) {
    const activeHandle = page?.pageHandle || pageHandle;
    return `${window.location.origin}/@${activeHandle}/${video.videoId}`;
  }

  async function copyShareUrl(video) {
    try {
      await navigator.clipboard.writeText(buildShareUrl(video));
      setShareVideo((current) => current ? { ...current, copied: true } : current);
    } catch {
      setShareError('Could not copy this video link. Select and copy the Video URL above.');
    }
  }

  if (notFound) {
    return (
      <section className="form-card public-page-shell">
        <div className="eyebrow">67cast Creator Page</div>
        <h1>Handle not found</h1>
        <p className="support-copy">
          We could not find a creator page for @{pageHandle}. Double-check the handle or head back home.
        </p>
        <div className="hero-actions">
          <Link className="button button-primary" to="/">
            Back to Home
          </Link>
        </div>
      </section>
    );
  }

  return (
    <>
      <section className="page-header public-page-header public-creator-header">
        <div className="public-creator-avatar">
          {page?.profileImageUrl ? (
            <img src={page.profileImageUrl} alt={`${page?.creatorName || 'Creator'} profile`} />
          ) : (
            <span>{getDisplayInitials(page?.creatorName)}</span>
          )}
        </div>
        <div className="public-creator-copy">
          <div className="eyebrow">67cast Creator Page</div>
          <h1>{page?.creatorName || 'Loading creator page'}</h1>
          <p className="lead-copy">@{page?.pageHandle || pageHandle}</p>
          <p className="support-copy">
            {page?.description || 'Loading published videos for this creator.'}
          </p>
          <ErrorMessage>{error}</ErrorMessage>
        </div>
      </section>

      <section className="public-video-feed" aria-label="Published videos">
        {page?.videos?.length ? (
          <>
            <p role="status" className="support-copy">Showing {Math.min(visibleVideoCount, page.videos.length)} of {page.videos.length} videos.</p>
            <div className="public-video-grid" ref={feedRef}>
              {page.videos.slice(0, visibleVideoCount).map((video) => (
                <article className="info-card public-video-card" key={video.videoId}>
                  <Link className="public-video-link" to={`/@${page.pageHandle}/${video.videoId}`}>
                    <div className="public-video-thumbnail">
                      {video.thumbnailUrl ? (
                        <img src={video.thumbnailUrl} alt={`${video.videoName} thumbnail`} />
                      ) : (
                        <div className="video-list-thumbnail-fallback">PNG</div>
                      )}
                    </div>
                    <div className="public-video-copy">
                      <h2>{video.videoName}</h2>
                      <p><strong>Published:</strong> {formatDate(video.datePublished || video.dateUploaded)}</p>
                    </div>
                  </Link>
                  <div className="public-video-actions">
                    <Link className="button button-primary" to={`/@${page.pageHandle}/${video.videoId}`}>
                      View Video<span className="visually-hidden">: {video.videoName}</span>
                    </Link>
                    <button
                      className="button button-secondary"
                      type="button"
                      aria-label={`Share: ${video.videoName}`}
                      onClick={() => { setShareError(''); setShareVideo({ ...video, copied: false }); }}
                    >
                      Share<span className="visually-hidden">: {video.videoName}</span>
                    </button>
                  </div>
                </article>
              ))}
            </div>
            {visibleVideoCount < page.videos.length ? (
              <div className="public-load-more-sentinel" >
                <button className="button button-secondary" type="button" onClick={() => setVisibleVideoCount((count) => Math.min(count + 6, page.videos.length))}>Load more videos</button>
              </div>
            ) : null}
          </>
        ) : (
          <article className="info-card public-video-empty">
            <h2>No published videos yet</h2>
            <p className="support-copy">
              This creator has not published any videos yet. Check back soon.
            </p>
          </article>
        )}
      </section>

      {shareVideo ? (
        <Modal className="share-modal-card" labelledBy="share-video-title" onClose={() => setShareVideo(null)}>
            <h2 id="share-video-title" tabIndex={-1}>Share {shareVideo.videoName}</h2>
            <p className="support-copy">Send this video link however you like.</p>
            <div className="share-link-shell">
              <span className="share-link-label">Video URL</span>
              <a href={buildShareUrl(shareVideo)} target="_blank" rel="noreferrer">
                {buildShareUrl(shareVideo)}
              </a>
            </div>
            <ErrorMessage>{shareError}</ErrorMessage>
            <StatusMessage>{shareVideo.copied ? 'Video link copied.' : ''}</StatusMessage>
            <div className="share-grid">
              <ShareAction
                className="button button-primary share-action"
                type="button"
                onClick={() => copyShareUrl(shareVideo)}
                icon={<CopyIcon />}
                label={shareVideo.copied ? 'Copied' : 'Copy URL'}
              />
              <ShareAction
                as="a"
                href={`sms:?&body=${encodeURIComponent(`Watch ${shareVideo.videoName} on 67cast: ${buildShareUrl(shareVideo)}`)}`}
                icon={<SmsIcon />}
                label="Text"
              />
              <ShareAction
                as="a"
                href={`mailto:?subject=${encodeURIComponent(`Watch ${shareVideo.videoName} on 67cast`)}&body=${encodeURIComponent(`I wanted to share this 67cast video with you:\n\n${buildShareUrl(shareVideo)}`)}`}
                icon={<EmailIcon />}
                label="Email"
              />
              <ShareAction
                as="a"
                href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(buildShareUrl(shareVideo))}`}
                target="_blank"
                rel="noreferrer"
                icon={<FacebookIcon />}
                label="Facebook"
              />
              <ShareAction
                as="a"
                href={`https://twitter.com/intent/tweet?url=${encodeURIComponent(buildShareUrl(shareVideo))}&text=${encodeURIComponent(`Watch ${shareVideo.videoName} on 67cast`)}`}
                target="_blank"
                rel="noreferrer"
                icon={<XIcon />}
                label="X"
              />
              <ShareAction
                as="a"
                href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(buildShareUrl(shareVideo))}`}
                target="_blank"
                rel="noreferrer"
                icon={<LinkedInIcon />}
                label="LinkedIn"
              />
            </div>
            <div className="form-actions">
              <button className="button button-secondary" type="button" onClick={() => setShareVideo(null)}>
                Close
              </button>
            </div>
        </Modal>
      ) : null}
    </>
  );
}

function PublicVideoPage() {
  const { pageHandle: rawPageHandle = '', videoId = '' } = useParams();
  const pageHandle = rawPageHandle.startsWith('@') ? rawPageHandle.slice(1) : '';
  const [page, setPage] = useState(null);
  const [error, setError] = useState('');
  const [notFound, setNotFound] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);

  useEffect(() => {
    if (!pageHandle || !videoId) {
      setNotFound(true);
      return;
    }

    setError('');
    setNotFound(false);

    getPublicVideoPage(pageHandle, videoId)
      .then((payload) => {
        if (!payload) {
          setPage(null);
          setNotFound(true);
          return;
        }

        setPage(payload);
      })
      .catch((err) => setError(err.message));
  }, [pageHandle, videoId]);

  function formatDate(value) {
    if (!value) {
      return 'Recently published';
    }

    return new Date(value).toLocaleDateString();
  }

  async function copyVideoLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setLinkCopied(true);
    } catch {
      setError('Could not copy this video link.');
    }
  }

  if (notFound) {
    return (
      <section className="form-card public-page-shell">
        <div className="eyebrow">67cast Video</div>
        <h1>Published video not found</h1>
        <p className="support-copy">
          We could not find that published video for @{pageHandle}.
        </p>
        <div className="hero-actions">
          <Link className="button button-primary" to={`/@${pageHandle}`}>
            Back to Creator Page
          </Link>
        </div>
      </section>
    );
  }

  return (
    <>
      <section className="page-header public-page-header">
        <div className="eyebrow">67cast Video</div>
        <h1>{page?.video?.videoName || 'Loading published video'}</h1>
        <p className="lead-copy">@{page?.pageHandle || pageHandle}</p>
        <p className="support-copy">
          {page?.description || 'Loading this published video.'}
        </p>
        <ErrorMessage>{error}</ErrorMessage>
      </section>

      <section className="public-video-feed" aria-label="Published videos">
        <article className="info-card public-video-detail-card">
          {page?.playbackUrl ? (
            <MediaPlayer src={page.playbackUrl} video={page.video} className="video-frame public-video-player" />
          ) : (
            <div className="video-frame public-video-player public-video-player-loading">Loading video...</div>
          )}

          <div className="public-video-detail-copy">
            <p><strong>Creator:</strong> {page?.creatorName || '67cast Creator'}</p>
            <p><strong>Published:</strong> {formatDate(page?.video?.datePublished || page?.video?.dateUploaded)}</p>
            <StatusMessage>{linkCopied ? 'Video link copied.' : ''}</StatusMessage>
            <div className="hero-actions">
              <button className="button button-secondary" type="button" onClick={copyVideoLink}>Copy video link</button>
              <Link className="button button-secondary" to={`/@${page?.pageHandle || pageHandle}`}>
                More from @{page?.pageHandle || pageHandle}
              </Link>
            </div>
          </div>
        </article>
      </section>
    </>
  );
}

function SignupPage() {
  const navigate = useNavigate();
  const [page, setPage] = useState(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [verificationNotice, setVerificationNotice] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [form, setForm] = useState({
    name: '',
    emailAddress: '',
    phoneNumber: '',
    password: '',
    confirmPassword: ''
  });

  useEffect(() => {
    getRegistrationPage()
      .then(setPage)
      .catch((err) => setError(err.message));
  }, []);

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setSuccess('');

    if (!/(?=.*[A-Za-z])(?=.*\d)(?=.*[^A-Za-z\d]).+/.test(form.password)) {
      setError('Password must include at least one letter, one number, and one special character.');
      return;
    }

    if (form.password !== form.confirmPassword) {
      setError('Password and confirm password must match.');
      return;
    }

    try {
      const result = await registerUser(form);
      setSuccess('');
      setVerificationNotice(`We sent a verification code to your ${result.verificationChannel || 'email'} at ${result.maskedDestination || form.emailAddress}.`);
      navigate('/verify', {
        state: {
          emailAddress: form.emailAddress,
          verificationChannel: result.verificationChannel,
          maskedDestination: result.maskedDestination
        }
      });
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <ContentPage
      eyebrow="Creator registration"
      title={page?.title || 'Video creator signup'}
      description={page?.description || 'Create an account to post your videos.'}
      error={error}
    >
      <AccessibleForm className="stack-form" onSubmit={handleSubmit}>
        <p className="support-copy compact-copy">All fields are required.</p>
        {page?.verificationMessage ? <p className="support-copy compact-copy">{page.verificationMessage}</p> : null}
        <label htmlFor="name">Name</label>
        <input autoComplete="name" id="name" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required />

        <label htmlFor="emailAddress">Email</label>
        <input
          id="emailAddress"
          type="email"
          autoComplete="email"
          value={form.emailAddress}
          onChange={(event) => setForm({ ...form, emailAddress: event.target.value })}
          required
        />

        <label htmlFor="phoneNumber">Phone Number</label>
        <input
          id="phoneNumber" type="tel" autoComplete="tel"
          value={form.phoneNumber}
          onChange={(event) => setForm({ ...form, phoneNumber: event.target.value })}
          required
        />

        <label htmlFor="password">Password</label>
        <div className="password-field">
          <input
            id="password" aria-describedby={error ? "password-hint form-error" : "password-hint"} aria-invalid={error.startsWith("Password must") || undefined}
            type={showPassword ? 'text' : 'password'}
            autoComplete="new-password"
            value={form.password}
            onChange={(event) => setForm({ ...form, password: event.target.value })}
            required
          />
          <button
            className="toggle-password"
            type="button"
            aria-pressed={showPassword} aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword((current) => !current)}
          >
            {showPassword ? 'Hide' : 'Show'}
          </button>
        </div>

        <p id="password-hint" className="support-copy compact-copy">
          Use at least one letter, one number, and one special character.
        </p>

        <label htmlFor="confirmPassword">Confirm Password</label>
        <div className="password-field">
          <input
            id="confirmPassword" aria-describedby={error ? "form-error" : undefined} aria-invalid={error.startsWith("Password and") || undefined}
            type={showConfirmPassword ? 'text' : 'password'}
            autoComplete="new-password"
            value={form.confirmPassword}
            onChange={(event) => setForm({ ...form, confirmPassword: event.target.value })}
            required
          />
          <button
            className="toggle-password"
            type="button"
            aria-pressed={showConfirmPassword} aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'} onClick={() => setShowConfirmPassword((current) => !current)}
          >
            {showConfirmPassword ? 'Hide' : 'Show'}
          </button>
        </div>

        <button className="button button-primary" type="submit">
          Create account
        </button>
        <StatusMessage>{success}</StatusMessage>
        <StatusMessage>{verificationNotice}</StatusMessage>
      </AccessibleForm>
    </ContentPage>
  );
}

function VerifyPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    emailAddress: location.state?.emailAddress || '',
    verificationCode: ''
  });

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');

    try {
      await verifyUser(form);
      navigate('/login');
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <ContentPage
      eyebrow="Verify your account"
      title="Enter your verification code"
      description={`We sent a six-digit code to your ${location.state?.verificationChannel || 'email'} ${location.state?.maskedDestination || ''}.`}
      error={error}
    >
      <AccessibleForm className="stack-form" onSubmit={handleSubmit}>
        <p className="support-copy compact-copy">All fields are required.</p>
        <label htmlFor="verifyEmail">Email</label>
        <input
          id="verifyEmail" autoComplete="email"
          type="email"
          value={form.emailAddress}
          onChange={(event) => setForm({ ...form, emailAddress: event.target.value })}
          required
        />

        <p id="verification-code-hint" className="support-copy">Enter the six digits from your verification message.</p>
        <label htmlFor="verificationCode">Verification Code</label>
        <input
          id="verificationCode" autoComplete="one-time-code" aria-describedby="verification-code-hint"
          value={form.verificationCode}
          onChange={(event) => setForm({ ...form, verificationCode: event.target.value })}
          inputMode="numeric"
          pattern="[0-9]{6}"
          maxLength={6}
          required
        />

        <button className="button button-primary" type="submit">
          Verify account
        </button>
      </AccessibleForm>
    </ContentPage>
  );
}

function LoginPage({ onLoggedIn }) {
  const navigate = useNavigate();
  const [page, setPage] = useState(null);
  const [error, setError] = useState('');
  const [showResetModal, setShowResetModal] = useState(false);
  const [resetEmailAddress, setResetEmailAddress] = useState('');
  const [isSubmittingReset, setIsSubmittingReset] = useState(false);
  const [resetMessage, setResetMessage] = useState('');
  const [resetError, setResetError] = useState('');
  const [form, setForm] = useState({
    emailAddress: '',
    password: ''
  });

  useEffect(() => {
    getLoginPage()
      .then(setPage)
      .catch((err) => setError(err.message));
  }, []);

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');

    try {
      const result = await loginUser(form);
      onLoggedIn({
        isAuthenticated: true,
        user: result.session
      });
      navigate('/dashboard');
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleResetRequest(event) {
    event.preventDefault();
    setResetError('');
    setResetMessage('');
    setIsSubmittingReset(true);

    try {
      const result = await requestPasswordReset({ emailAddress: resetEmailAddress });
      setResetMessage(result.message || 'A reset email has been sent.');
    } catch (err) {
      setResetError(err.message);
    } finally {
      setIsSubmittingReset(false);
    }
  }

  return (
    <>
      <ContentPage
        eyebrow="Creator access"
        title={page?.title || 'Member login'}
        description={page?.description || 'Pulling login page details from the backend.'}
        error={error}
      >
        <AccessibleForm className="stack-form" onSubmit={handleSubmit} autoComplete="on" method="post" action="/login">
          <label htmlFor="loginEmail">Email</label>
          <input
            id="loginEmail"
            name="email"
            type="email"
            autoComplete="username"
            inputMode="email"
            spellCheck={false}
            value={form.emailAddress}
            onChange={(event) => setForm({ ...form, emailAddress: event.target.value })}
            required
          />

          <label htmlFor="loginPassword">Password</label>
          <input
            id="loginPassword"
            name="password"
            type="password"
            autoComplete="current-password"
            value={form.password}
            onChange={(event) => setForm({ ...form, password: event.target.value })}
            required
          />

          <div className="form-actions">
            <button className="button button-primary" type="submit">
              Log in
            </button>
            <button
              className="button button-secondary"
              type="button"
              onClick={() => {
                setResetEmailAddress(form.emailAddress);
                setResetError('');
                setResetMessage('');
                setShowResetModal(true);
              }}
            >
              Reset password
            </button>
          </div>
        </AccessibleForm>
      </ContentPage>

      {showResetModal ? (
        <Modal labelledBy="reset-password-title" onClose={() => setShowResetModal(false)}>
            <h2 id="reset-password-title" tabIndex={-1}>Reset password</h2>
            <p className="support-copy">Enter your email address and we will send you a secure reset link.</p>
            <AccessibleForm className="stack-form" onSubmit={handleResetRequest}>
              <label htmlFor="resetEmail">Email Address</label>
              <input
                id="resetEmail"
                type="email"
                autoComplete="email"
                value={resetEmailAddress}
                onChange={(event) => setResetEmailAddress(event.target.value)}
                required
              />

              <StatusMessage>{isSubmittingReset ? 'Sending reset email...' : resetMessage}</StatusMessage>
              <ErrorMessage>{resetError}</ErrorMessage>

              <div className="form-actions">
                <button
                  className="button button-primary"
                  type="submit"
                  disabled={!resetEmailAddress || isSubmittingReset}
                >
                  Submit
                </button>
                <button
                  className="button button-secondary"
                  type="button"
                  onClick={() => setShowResetModal(false)}
                  disabled={isSubmittingReset}
                >
                  Cancel
                </button>
              </div>
            </AccessibleForm>
        </Modal>
      ) : null}
    </>
  );
}

function ResetPasswordPage({ onLoggedIn }) {
  const navigate = useNavigate();
  const location = useLocation();
  const query = new URLSearchParams(location.search);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [form, setForm] = useState({
    emailAddress: query.get('email') || '',
    resetToken: query.get('token') || '',
    password: '',
    confirmPassword: ''
  });

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setSuccess('');

    if (!form.emailAddress || !form.resetToken) {
      setError('Your password reset link is missing required information.');
      return;
    }

    if (!/(?=.*[A-Za-z])(?=.*\d)(?=.*[^A-Za-z\d]).+/.test(form.password)) {
      setError('Password must include at least one letter, one number, and one special character.');
      return;
    }

    if (form.password !== form.confirmPassword) {
      setError('Password and confirm password must match.');
      return;
    }

    setIsSubmitting(true);

    try {
      await completePasswordReset(form);
      const loginResult = await loginUser({
        emailAddress: form.emailAddress,
        password: form.password
      });
      setSuccess('Success');
      onLoggedIn({
        isAuthenticated: true,
        user: loginResult.session
      });
      window.setTimeout(() => navigate('/dashboard'), 700);
    } catch (err) {
      setError(err.message);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <ContentPage
      eyebrow="Reset your password"
      title="Create a new password"
      description="Choose a new password to regain access to your 67cast account."
      error={error}
    >
      <AccessibleForm className="stack-form" onSubmit={handleSubmit}>
        <p className="support-copy compact-copy">All fields are required.</p>
        <label htmlFor="resetEmailAddress">Email</label>
        <input
          id="resetEmailAddress"
          type="email"
          autoComplete="email"
          value={form.emailAddress}
          onChange={(event) => setForm({ ...form, emailAddress: event.target.value })}
          required
        />

        <label htmlFor="resetToken">Reset Token</label>
        <input
          id="resetToken"
          value={form.resetToken}
          onChange={(event) => setForm({ ...form, resetToken: event.target.value })}
          required
        />

        <p id="password-hint" className="support-copy">Use at least one letter, one number, and one special character.</p>
        <label htmlFor="resetPassword">New Password</label>
        <div className="password-field">
          <input
            id="resetPassword" aria-describedby={error ? "password-hint form-error" : "password-hint"} aria-invalid={error.startsWith("Password must") || undefined}
            type={showPassword ? 'text' : 'password'}
            autoComplete="new-password"
            value={form.password}
            onChange={(event) => setForm({ ...form, password: event.target.value })}
            required
          />
          <button className="toggle-password" type="button" aria-pressed={showPassword} aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword((current) => !current)}>
            {showPassword ? 'Hide' : 'Show'}
          </button>
        </div>

        <label htmlFor="resetConfirmPassword">Confirm Password</label>
        <div className="password-field">
          <input
            id="resetConfirmPassword" aria-describedby={error ? "form-error" : undefined} aria-invalid={error.startsWith("Password and") || undefined}
            type={showConfirmPassword ? 'text' : 'password'}
            autoComplete="new-password"
            value={form.confirmPassword}
            onChange={(event) => setForm({ ...form, confirmPassword: event.target.value })}
            required
          />
          <button className="toggle-password" type="button" aria-pressed={showConfirmPassword} aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'} onClick={() => setShowConfirmPassword((current) => !current)}>
            {showConfirmPassword ? 'Hide' : 'Show'}
          </button>
        </div>

        <div className="form-actions">
          <button className="button button-primary" type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Updating...' : 'Update password'}
          </button>
        </div>
        <StatusMessage>{success}</StatusMessage>
      </AccessibleForm>
    </ContentPage>
  );
}

function DashboardPage({ authState }) {
  const fileInputRef = useRef(null);
  const thumbnailInputRef = useRef(null);
  const profileImageInputRef = useRef(null);
  const profileCropStageRef = useRef(null);
  const profileCropDragStateRef = useRef(null);
  const pendingProfileImageRef = useRef(null);
  const profileCropStateRef = useRef(null);
  const pendingThumbnailVideoIdRef = useRef('');
  const [page, setPage] = useState(null);
  const [error, setError] = useState('');
  const [profileError, setProfileError] = useState('');
  const [profileSuccess, setProfileSuccess] = useState('');
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [profileImageError, setProfileImageError] = useState('');
  const [profileImageSuccess, setProfileImageSuccess] = useState('');
  const [isSavingProfileImage, setIsSavingProfileImage] = useState(false);
  const [pendingProfileImage, setPendingProfileImage] = useState(null);
  const [profileCropState, setProfileCropState] = useState(null);
  const [isUploadMode, setIsUploadMode] = useState(false);
  const [isDragActive, setIsDragActive] = useState(false);
  const [isUploadingVideo, setIsUploadingVideo] = useState(false);
  const [selectedVideoFile, setSelectedVideoFile] = useState(null);
  const [videoName, setVideoName] = useState('');
  const [videoUploadError, setVideoUploadError] = useState('');
  const [videoUploadSuccess, setVideoUploadSuccess] = useState('');
  const [videoActionError, setVideoActionError] = useState('');
  const [videoActionSuccess, setVideoActionSuccess] = useState('');
  const [activeVideoId, setActiveVideoId] = useState('');
  const [videoModalState, setVideoModalState] = useState(null);
  const [thumbnailUploadVideoId, setThumbnailUploadVideoId] = useState('');
  const [editingVideoId, setEditingVideoId] = useState('');
  const [editingVideoName, setEditingVideoName] = useState('');
  const nameEditReturnId = useRef('');
  useEffect(() => {
    if (!editingVideoId && nameEditReturnId.current) {
      document.getElementById(nameEditReturnId.current)?.focus();
      nameEditReturnId.current = '';
    }
  }, [editingVideoId]);
  const [profileForm, setProfileForm] = useState({
    name: '',
    phoneNumber: '',
    pageHandle: '',
    marketingEmailAddress: '',
    marketingPhoneNumber: ''
  });

  function formatPhoneNumber(value) {
    const digits = value.replace(/\D/g, '');
    if (digits.length !== 10) {
      return value;
    }

    return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
  }

  function formatFileSize(sizeInBytes) {
    if (!sizeInBytes) {
      return '0 MB';
    }

    const sizeInMegabytes = sizeInBytes / (1024 * 1024);
    if (sizeInMegabytes >= 1024) {
      return `${(sizeInMegabytes / 1024).toFixed(2)} GB`;
    }

    return `${sizeInMegabytes.toFixed(2)} MB`;
  }

  function formatDateTime(value) {
    if (!value) {
      return 'Not published';
    }

    return new Date(value).toLocaleString();
  }

  function clampProfileCropOffsets(offsetX, offsetY, scale, naturalWidth, naturalHeight) {
    const cropSize = 280;
    const scaledWidth = naturalWidth * scale;
    const scaledHeight = naturalHeight * scale;
    const minOffsetX = Math.min(0, cropSize - scaledWidth);
    const minOffsetY = Math.min(0, cropSize - scaledHeight);

    return {
      offsetX: Math.min(0, Math.max(minOffsetX, offsetX)),
      offsetY: Math.min(0, Math.max(minOffsetY, offsetY))
    };
  }

  async function readImageDimensions(file) {
    const objectUrl = URL.createObjectURL(file);

    try {
      const dimensions = await new Promise((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve({
          objectUrl,
          width: image.naturalWidth,
          height: image.naturalHeight
        });
        image.onerror = () => reject(new Error('The selected image could not be read.'));
        image.src = objectUrl;
      });

      return dimensions;
    } catch (error) {
      URL.revokeObjectURL(objectUrl);
      throw error;
    }
  }

  async function handleProfileImageFileSelection(file) {
    if (!file) {
      return;
    }

    if (!['image/png', 'image/jpeg', 'image/jpg'].includes(file.type)) {
      setProfileImageError('Only PNG, JPG, and JPEG images are supported.');
      setProfileImageSuccess('');
      return;
    }

    setProfileImageError('');
    setProfileImageSuccess('');

    try {
      if (profileCropStateRef.current?.sourceUrl?.startsWith('blob:')) {
        URL.revokeObjectURL(profileCropStateRef.current.sourceUrl);
      }

      const { objectUrl, width, height } = await readImageDimensions(file);
      const cropSize = 280;
      const baseScale = Math.max(cropSize / width, cropSize / height);
      const scaledWidth = width * baseScale;
      const scaledHeight = height * baseScale;

      setProfileCropState({
        sourceUrl: objectUrl,
        fileName: file.name.replace(/\.[^.]+$/, '') || 'profile-image',
        naturalWidth: width,
        naturalHeight: height,
        baseScale,
        zoom: 1,
        offsetX: (cropSize - scaledWidth) / 2,
        offsetY: (cropSize - scaledHeight) / 2,
        contentType: 'image/png'
      });
    } catch (err) {
      setProfileImageError(err.message);
    }
  }

  function updateProfileCropZoom(nextZoom) {
    setProfileCropState((current) => {
      if (!current) {
        return current;
      }

      const cropSize = 280;
      const previousScale = current.baseScale * current.zoom;
      const nextScale = current.baseScale * nextZoom;
      const focusX = cropSize / 2;
      const focusY = cropSize / 2;
      const relativeX = (focusX - current.offsetX) / (current.naturalWidth * previousScale);
      const relativeY = (focusY - current.offsetY) / (current.naturalHeight * previousScale);
      const unclampedOffsetX = focusX - relativeX * (current.naturalWidth * nextScale);
      const unclampedOffsetY = focusY - relativeY * (current.naturalHeight * nextScale);
      const clamped = clampProfileCropOffsets(unclampedOffsetX, unclampedOffsetY, nextScale, current.naturalWidth, current.naturalHeight);

      return {
        ...current,
        zoom: nextZoom,
        offsetX: clamped.offsetX,
        offsetY: clamped.offsetY
      };
    });
  }

  function cancelProfileCrop() {
    if (profileCropState?.sourceUrl.startsWith('blob:')) URL.revokeObjectURL(profileCropState.sourceUrl);
    setProfileCropState(null);
    if (profileImageInputRef.current) profileImageInputRef.current.value = '';
  }

  function moveProfileCrop(dx, dy) {
    setProfileCropState((current) => current ? { ...current,
      ...clampProfileCropOffsets(current.offsetX + dx, current.offsetY + dy,
        current.baseScale * current.zoom, current.naturalWidth, current.naturalHeight)
    } : current);
  }

  function handleProfileCropPointerDown(event) {
    if (!profileCropState) {
      return;
    }

    event.preventDefault();
    profileCropDragStateRef.current = {
      pointerX: event.clientX,
      pointerY: event.clientY,
      offsetX: profileCropState.offsetX,
      offsetY: profileCropState.offsetY
    };
  }

  async function confirmProfileImageCrop() {
    if (!profileCropState) {
      return;
    }

    const image = await new Promise((resolve, reject) => {
      const nextImage = new Image();
      nextImage.onload = () => resolve(nextImage);
      nextImage.onerror = () => reject(new Error('The image crop preview could not be created.'));
      nextImage.src = profileCropState.sourceUrl;
    });

    const outputSize = 512;
    const cropSize = 280;
    const scale = profileCropState.baseScale * profileCropState.zoom;
    const canvas = document.createElement('canvas');
    canvas.width = outputSize;
    canvas.height = outputSize;

    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('The profile image canvas could not be created.');
    }

    context.clearRect(0, 0, outputSize, outputSize);
    context.save();
    context.beginPath();
    context.arc(outputSize / 2, outputSize / 2, outputSize / 2, 0, Math.PI * 2);
    context.closePath();
    context.clip();

    const multiplier = outputSize / cropSize;
    context.drawImage(
      image,
      profileCropState.offsetX * multiplier,
      profileCropState.offsetY * multiplier,
      profileCropState.naturalWidth * scale * multiplier,
      profileCropState.naturalHeight * scale * multiplier
    );
    context.restore();

    const blob = await new Promise((resolve, reject) => {
      canvas.toBlob((nextBlob) => {
        if (!nextBlob) {
          reject(new Error('The cropped profile image could not be created.'));
          return;
        }

        resolve(nextBlob);
      }, 'image/png');
    });

    const nextProfileImage = {
      blob,
      fileName: `${profileCropState.fileName || 'profile-image'}.png`,
      contentType: 'image/png',
      previewUrl: URL.createObjectURL(blob)
    };

    setPendingProfileImage((current) => {
      if (current?.previewUrl?.startsWith('blob:')) {
        URL.revokeObjectURL(current.previewUrl);
      }

      return nextProfileImage;
    });

    URL.revokeObjectURL(profileCropState.sourceUrl);
    setProfileCropState(null);
    await handleProfileImageSave(nextProfileImage);
  }

  async function handleProfileImageSave(uploadPayload = pendingProfileImage) {
    if (!uploadPayload?.blob) {
      setProfileImageError('Please choose and crop an image before saving.');
      return;
    }

    setIsSavingProfileImage(true);
    setProfileImageError('');
    setProfileImageSuccess('');

    try {
      const preparation = await prepareProfileImageUpload({
        fileName: uploadPayload.fileName,
        contentType: uploadPayload.contentType
      });

      const uploadResponse = await fetch(preparation.uploadUrl, {
        method: 'PUT',
        headers: preparation.headers || {},
        body: uploadPayload.blob
      });

      if (!uploadResponse.ok) {
        throw new Error('The profile image could not be uploaded to storage.');
      }

      const result = await completeProfileImageUpload({
        profileImageObjectKey: preparation.profileImageObjectKey
      });

      setPage((current) => current ? { ...current, userInformation: result.userInformation } : current);
      setProfileImageSuccess('Profile image updated successfully.');
      setPendingProfileImage((current) => {
        if (current?.previewUrl?.startsWith('blob:')) {
          URL.revokeObjectURL(current.previewUrl);
        }

        return null;
      });
      if (profileImageInputRef.current) {
        profileImageInputRef.current.value = '';
      }
    } catch (err) {
      setProfileImageError(err.message);
    } finally {
      setIsSavingProfileImage(false);
    }
  }

  async function captureThumbnailBlob(file) {
    const video = document.createElement('video');
    const canvas = document.createElement('canvas');
    const objectUrl = URL.createObjectURL(file);

    try {
      video.src = objectUrl;
      video.muted = true;
      video.playsInline = true;
      video.preload = 'metadata';

      await new Promise((resolve, reject) => {
        video.addEventListener('loadeddata', resolve, { once: true });
        video.addEventListener('error', () => reject(new Error('The video preview could not be generated.')), { once: true });
      });

      video.currentTime = Math.min(0.1, Math.max(video.duration || 0, 0.1));
      await new Promise((resolve) => {
        video.addEventListener('seeked', resolve, { once: true });
      });

      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;

      const context = canvas.getContext('2d');
      if (!context) {
        throw new Error('The thumbnail canvas could not be created.');
      }

      context.drawImage(video, 0, 0, canvas.width, canvas.height);

      return await new Promise((resolve, reject) => {
        canvas.toBlob((blob) => {
          if (!blob) {
            reject(new Error('The thumbnail image could not be created.'));
            return;
          }

          resolve(blob);
        }, 'image/png');
      });
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  }

  useEffect(() => {
    getDashboard()
      .then((payload) => {
        setPage(payload);
        setProfileForm({
          name: payload.userInformation?.name || authState.user?.name || '',
          phoneNumber: payload.userInformation?.phoneNumber || '',
          pageHandle: payload.userInformation?.pageHandle || '',
          marketingEmailAddress: payload.userInformation?.marketingEmailAddress || payload.userInformation?.emailAddress || authState.user?.emailAddress || '',
          marketingPhoneNumber: payload.userInformation?.marketingPhoneNumber || payload.userInformation?.phoneNumber || ''
        });
      })
      .catch((err) => setError(err.message));
  }, [authState.user?.emailAddress, authState.user?.name]);

  useEffect(() => {
    function handlePointerMove(event) {
      const dragState = profileCropDragStateRef.current;
      if (!dragState) {
        return;
      }

      setProfileCropState((current) => {
        if (!current) {
          return current;
        }

        const scale = current.baseScale * current.zoom;
        const unclampedOffsetX = dragState.offsetX + ((event.clientX - dragState.pointerX) * 280 / (profileCropStageRef.current?.clientWidth || 280));
        const unclampedOffsetY = dragState.offsetY + ((event.clientY - dragState.pointerY) * 280 / (profileCropStageRef.current?.clientWidth || 280));
        const clamped = clampProfileCropOffsets(unclampedOffsetX, unclampedOffsetY, scale, current.naturalWidth, current.naturalHeight);

        return {
          ...current,
          offsetX: clamped.offsetX,
          offsetY: clamped.offsetY
        };
      });
    }

    function handlePointerUp() {
      profileCropDragStateRef.current = null;
    }

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };
  }, []);

  useEffect(() => {
    pendingProfileImageRef.current = pendingProfileImage;
  }, [pendingProfileImage]);

  useEffect(() => {
    profileCropStateRef.current = profileCropState;
  }, [profileCropState]);

  useEffect(() => () => {
    if (pendingProfileImageRef.current?.previewUrl?.startsWith('blob:')) {
      URL.revokeObjectURL(pendingProfileImageRef.current.previewUrl);
    }

    if (profileCropStateRef.current?.sourceUrl?.startsWith('blob:')) {
      URL.revokeObjectURL(profileCropStateRef.current.sourceUrl);
    }
  }, []);

  function handleVideoFileSelection(file) {
    if (!file) {
      return;
    }

    setSelectedVideoFile(file);
    setVideoName((current) => current || file.name.replace(/\.[^.]+$/, ''));
    setIsUploadMode(true);
    setIsDragActive(false);
    setVideoUploadError('');
    setVideoUploadSuccess('');
  }

  async function handleVideoUpload() {
    if (!selectedVideoFile) {
      setVideoUploadError('Please choose a video file before uploading.');
      return;
    }

    if (!videoName.trim()) {
      setVideoUploadError('Please add a video name before uploading.');
      return;
    }

    setIsUploadingVideo(true);
    setVideoUploadError('');
    setVideoUploadSuccess('');

    try {
      const thumbnailBlob = await captureThumbnailBlob(selectedVideoFile);
      const thumbnailFileName = `${selectedVideoFile.name.replace(/\.[^.]+$/, '') || 'video'}-thumbnail.png`;
      const preparation = await prepareDashboardVideoUpload({
        videoName: videoName.trim(),
        fileName: selectedVideoFile.name,
        contentType: selectedVideoFile.type || 'video/mp4',
        thumbnailFileName,
        thumbnailContentType: 'image/png'
      });

      const uploadHeaders = preparation.headers || {};
      const uploadResponse = await fetch(preparation.uploadUrl, {
        method: 'PUT',
        headers: uploadHeaders,
        body: selectedVideoFile
      });

      if (!uploadResponse.ok) {
        throw new Error('The video could not be uploaded to storage.');
      }

      const thumbnailUploadHeaders = preparation.thumbnailHeaders || {};
      const thumbnailUploadResponse = await fetch(preparation.thumbnailUploadUrl, {
        method: 'PUT',
        headers: thumbnailUploadHeaders,
        body: thumbnailBlob
      });

      if (!thumbnailUploadResponse.ok) {
        throw new Error('The thumbnail could not be uploaded to storage.');
      }

      const result = await completeDashboardVideoUpload({
        videoName: videoName.trim(),
        fileName: selectedVideoFile.name,
        contentType: selectedVideoFile.type || 'video/mp4',
        objectKey: preparation.objectKey,
        thumbnailObjectKey: preparation.thumbnailObjectKey
      });
      setVideoUploadSuccess(result.message || `${selectedVideoFile.name} uploaded successfully.`);
      setVideoActionError('');
      setVideoActionSuccess('');
      setPage((current) =>
        current
          ? {
              ...current,
              uploadedVideos: [result.uploadedVideo, ...(current.uploadedVideos || [])]
            }
          : current
      );
      setSelectedVideoFile(null);
      setVideoName('');
      setIsUploadMode(false);
    } catch (err) {
      setVideoUploadError(err.message);
    } finally {
      setIsUploadingVideo(false);
    }
  }

  async function executeVideoAction(action, video) {
    setActiveVideoId(video.videoId);
    setVideoActionError('');
    setVideoActionSuccess('');

    try {
      if (action === 'delete') {
        const result = await deleteVideo(video.videoId);
        setPage((current) =>
          current
            ? {
                ...current,
                uploadedVideos: (current.uploadedVideos || []).filter((item) => item.videoId !== result.videoId)
              }
            : current
        );
        setVideoActionSuccess('Video deleted successfully.');
      } else {
        const nextState = action === 'publish';
        const result = await updateVideoPublishStatus(video.videoId, nextState);
        setPage((current) =>
          current
            ? {
                ...current,
                uploadedVideos: (current.uploadedVideos || []).map((item) =>
                  item.videoId === result.uploadedVideo.videoId ? result.uploadedVideo : item
                )
              }
            : current
        );
        setVideoActionSuccess(`Video ${nextState ? 'published' : 'unpublished'} successfully.`);
      }
    } catch (err) {
      setVideoActionError(err.message);
    } finally {
      setActiveVideoId('');
      setVideoModalState(null);
    }
  }

  async function handleThumbnailReplacement(video, file) {
    if (!file) {
      return;
    }

    setThumbnailUploadVideoId(video.videoId);
    setVideoActionError('');
    setVideoActionSuccess('');

    try {
      const preparation = await prepareThumbnailUpload(video.videoId, {
        fileName: file.name,
        contentType: file.type || 'image/png'
      });

      const uploadResponse = await fetch(preparation.uploadUrl, {
        method: 'PUT',
        headers: preparation.headers || {},
        body: file
      });

      if (!uploadResponse.ok) {
        throw new Error('The thumbnail could not be uploaded to storage.');
      }

      const result = await completeThumbnailUpload(video.videoId, {
        thumbnailObjectKey: preparation.thumbnailObjectKey
      });

      setPage((current) =>
        current
          ? {
              ...current,
              uploadedVideos: (current.uploadedVideos || []).map((item) =>
                item.videoId === result.uploadedVideo.videoId ? result.uploadedVideo : item
              )
            }
          : current
      );
      setVideoActionSuccess('Thumbnail updated successfully.');
    } catch (err) {
      setVideoActionError(err.message);
    } finally {
      setThumbnailUploadVideoId('');
      pendingThumbnailVideoIdRef.current = '';
      if (thumbnailInputRef.current) {
        thumbnailInputRef.current.value = '';
      }
    }
  }

  async function handleVideoNameSave(videoId) {
    if (!editingVideoName.trim()) {
      setVideoActionError('Please add a video name.');
      return;
    }

    setActiveVideoId(videoId);
    setVideoActionError('');
    setVideoActionSuccess('');

    try {
      const result = await updateVideoMetadata(videoId, { videoName: editingVideoName.trim() });
      setPage((current) =>
        current
          ? {
              ...current,
              uploadedVideos: (current.uploadedVideos || []).map((item) =>
                item.videoId === result.uploadedVideo.videoId ? result.uploadedVideo : item
              )
            }
          : current
      );
      setEditingVideoId('');
      setEditingVideoName('');
      setVideoActionSuccess('Video name updated successfully.');
    } catch (err) {
      setVideoActionError(err.message);
    } finally {
      setActiveVideoId('');
    }
  }

  function openVideoActionModal(action, video) {
    if (action === 'publish' && !(page?.userInformation?.pageHandle || '').trim()) {
      setVideoActionError('Create a page handle before publishing any video.');
      setVideoActionSuccess('');
      return;
    }

    const config = action === 'delete'
      ? {
          action,
          video,
          title: 'Delete video',
          description: `Are you sure you want to delete "${video.videoName}"? Once deleted, it will be removed from the site completely.`,
          confirmLabel: 'Delete video',
          confirmClassName: 'button-danger'
        }
      : {
          action,
          video,
          title: action === 'publish' ? 'Publish video' : 'Unpublish video',
          description: `${action === 'publish' ? 'Publish' : 'Unpublish'} "${video.videoName}" now?`,
          confirmLabel: action === 'publish' ? 'Publish video' : 'Unpublish video',
          confirmClassName: action === 'publish' ? 'button-primary' : 'button-secondary'
        };

    setVideoModalState(config);
  }

  async function handleProfileSave(event) {
    event.preventDefault();
    setProfileError('');
    setProfileSuccess('');
    setIsSavingProfile(true);

    try {
      const result = await updateDashboardProfile(profileForm);
      setPage((current) => current ? { ...current, userInformation: result.userInformation } : current);
      setProfileForm({
        name: result.userInformation.name,
        phoneNumber: result.userInformation.phoneNumber,
        pageHandle: result.userInformation.pageHandle || '',
        marketingEmailAddress: result.userInformation.marketingEmailAddress,
        marketingPhoneNumber: result.userInformation.marketingPhoneNumber
      });
      setProfileSuccess('Profile updated successfully.');
    } catch (err) {
      setProfileError(err.message);
    } finally {
      setIsSavingProfile(false);
    }
  }

  return (
    <>
      <section className="page-header">
        <div className="eyebrow">67Cast Dashboard</div>
        <h1>{page?.title || 'Loading your seminar dashboard'}</h1>
        <p className="lead-copy">
          {page?.welcomeMessage || `Welcome back, ${authState.user?.name || 'member'}.`}
        </p>
        <p className="support-copy">
          {page?.description || 'Pulling seminar details, presenter information, and video access from the backend.'}
        </p>
        <ErrorMessage>{error}</ErrorMessage>
      </section>

      <section className="info-grid">
        <article className="info-card profile-image-card">
          <div className="card-header-row">
            <h2>User Information</h2>
          </div>
          <div className="profile-image-layout">
            <button
              className="profile-image-preview-shell"
              aria-label="Change your profile image"
              type="button"
              onClick={() => profileImageInputRef.current?.click()}
            >
              <div className="profile-image-preview">
                {pendingProfileImage?.previewUrl || page?.userInformation?.profileImageUrl ? (
                  <img
                    src={pendingProfileImage?.previewUrl || page?.userInformation?.profileImageUrl}
                    alt="Profile preview"
                  />
                ) : (
                    <span>{getDisplayInitials(page?.userInformation?.name || authState.user?.name)}</span>
                  )}
                </div>
            </button>

            <div className="profile-image-copy">
              <p><strong>Email:</strong> {page?.userInformation?.emailAddress || authState.user?.emailAddress || 'user@example.com'}</p>
              <p className="support-copy compact-copy">
                Click the image to update your public profile picture.
              </p>
              <ErrorMessage>{profileImageError}</ErrorMessage>
              <StatusMessage>{profileImageSuccess}</StatusMessage>
            </div>
          </div>

          <input
            ref={profileImageInputRef}
            aria-label="Choose a profile image"
            type="file"
            accept="image/png,image/jpeg,.jpg,.jpeg"
            hidden
            onChange={(event) => {
              const file = event.target.files?.[0];
              handleProfileImageFileSelection(file);
            }}
          />

          <AccessibleForm className="stack-form profile-handle-form" onSubmit={handleProfileSave}>
            <label htmlFor="profileName">Name</label>
            <input
              id="profileName" autoComplete="name"
              value={profileForm.name}
              onChange={(event) => setProfileForm({ ...profileForm, name: event.target.value })}
              required
            />

            <label htmlFor="profilePhone">Phone</label>
            <input
              id="profilePhone" type="tel" autoComplete="tel"
              value={profileForm.phoneNumber}
              onChange={(event) => setProfileForm({ ...profileForm, phoneNumber: event.target.value })}
              onBlur={(event) =>
                setProfileForm((current) => ({
                  ...current,
                  phoneNumber: formatPhoneNumber(event.target.value)
                }))
              }
              required
            />

            <label htmlFor="profilePageHandle">Page Handle</label>
            <input
              id="profilePageHandle" aria-describedby="page-handle-hint"
              value={profileForm.pageHandle}
              onChange={(event) =>
                setProfileForm({
                  ...profileForm,
                  pageHandle: event.target.value.toLowerCase().replace(/\s+/g, '')
                })
              }
              placeholder="your-handle"
            />
            <p id="page-handle-hint" className="support-copy compact-copy">
              Required before publishing videos. Use lowercase letters, numbers, hyphens, or underscores.
            </p>

            <label htmlFor="profileMarketingEmail">Marketing Email</label>
            <input
              id="profileMarketingEmail" autoComplete="email"
              type="email"
              value={profileForm.marketingEmailAddress}
              onChange={(event) => setProfileForm({ ...profileForm, marketingEmailAddress: event.target.value })}
              required
            />

            <label htmlFor="profileMarketingPhone">Marketing Phone</label>
            <input
              id="profileMarketingPhone" type="tel" autoComplete="tel"
              value={profileForm.marketingPhoneNumber}
              onChange={(event) => setProfileForm({ ...profileForm, marketingPhoneNumber: event.target.value })}
              onBlur={(event) =>
                setProfileForm((current) => ({
                  ...current,
                  marketingPhoneNumber: formatPhoneNumber(event.target.value)
                }))
              }
              required
            />

            <div className="form-actions">
              <button className="button button-primary" type="submit" disabled={isSavingProfile}>
                {isSavingProfile ? 'Saving...' : 'Save Profile'}
              </button>
            </div>
            <ErrorMessage>{profileError}</ErrorMessage>
            <StatusMessage>{profileSuccess}</StatusMessage>
          </AccessibleForm>
        </article>

        <article className={`info-card upload-card ${isDragActive ? 'upload-card-active' : ''}`}>
          <div className="card-header-row">
            <h2>Add Video</h2>
            {!isUploadMode ? (
              <button
                className="button button-primary"
                type="button"
                onClick={() => setIsUploadMode(true)}
              >
                Add Video
              </button>
            ) : (
              <button
                className="button button-secondary"
                type="button"
                onClick={() => {
                  setIsUploadMode(false);
                  setIsDragActive(false);
                  setSelectedVideoFile(null);
                  setVideoName('');
                }}
              >
                Cancel
              </button>
            )}
          </div>

          {!isUploadMode ? (
            <p className="support-copy">Add a new video to start building a gated lead capture experience.</p>
          ) : (
            <>
              <input
                ref={fileInputRef}
                aria-label="Choose a video file"
                hidden
                type="file"
                accept="video/*"
                onChange={(event) => handleVideoFileSelection(event.target.files?.[0] || null)}
              />
              <div
                className="upload-dropzone"
                role="group"
                aria-label="Video upload"
                onDragOver={(event) => {
                  event.preventDefault();
                  setIsDragActive(true);
                }}
                onDragLeave={(event) => {
                  event.preventDefault();
                  setIsDragActive(false);
                }}
                onDrop={(event) => {
                  event.preventDefault();
                  handleVideoFileSelection(event.dataTransfer.files?.[0] || null);
                }}
              >
                <div className="upload-dropzone-label">Drop your video here</div>
                <p className="support-copy">
                  Drag a video file into this area or browse your computer to upload it.
                </p>
                <label htmlFor="videoName">Name</label>
                <input
                  id="videoName" maxLength={160}
                  value={videoName}
                  onChange={(event) => setVideoName(event.target.value)}
                  onClick={(event) => event.stopPropagation()}
                  onKeyDown={(event) => event.stopPropagation()}
                  placeholder="Enter the video name"
                  required
                />
                <div className="upload-file-shell">
                  <span className="upload-file-label">File Name</span>
                  {selectedVideoFile ? (
                    <div className="flash-banner upload-selection">
                      <strong>{selectedVideoFile.name}</strong>
                      <span>{formatFileSize(selectedVideoFile.size)}</span>
                    </div>
                  ) : (
                    <p className="support-copy compact-copy">Choose a video file to see the selected file name.</p>
                  )}
                </div>
                <div className="form-actions">
                  <button
                    className="button button-primary"
                    type="button"
                    onClick={(event) => {
                      event.stopPropagation();
                      fileInputRef.current?.click();
                    }}
                  >
                    Search your computer
                  </button>
                </div>
                <div className="form-actions upload-actions">
                  <button
                    className="button button-primary"
                    type="button"
                    onClick={(event) => {
                      event.stopPropagation();
                      handleVideoUpload();
                    }}
                    disabled={!selectedVideoFile || isUploadingVideo}
                  >
                    {isUploadingVideo ? 'Uploading...' : 'Upload Video'}
                  </button>
                </div>
              </div>
            </>
          )}
          <ErrorMessage>{videoUploadError}</ErrorMessage>
          <StatusMessage>{videoUploadSuccess}</StatusMessage>
        </article>

        <article className="info-card">
          <h2>{page?.video?.title || 'Featured creator video'}</h2>
          <p>{page?.video?.description || 'Your seminar video will appear here when the S3 URL is returned.'}</p>
          {page?.video?.downloadUrl ? (
            <>
              <MediaPlayer src={page.video.downloadUrl} video={page.video} label={page.video.title} />
              <a className="button button-secondary" href={page.video.downloadUrl}>
                Download from S3
              </a>
            </>
          ) : (
            <p className="support-copy">The video link is still being loaded.</p>
          )}
        </article>
      </section>

      <section className="info-grid dashboard-video-list-section">
        <article className="info-card dashboard-video-list-card">
          <div className="card-header-row">
            <h2>Your Uploaded Videos</h2>
            {(page?.userInformation?.pageHandle || '').trim() ? (
              <Link className="button button-secondary" to={`/@${page.userInformation.pageHandle}`}>
                View Your Page
              </Link>
            ) : (
              <span className="support-copy compact-copy">Set a page handle to get your public link.</span>
            )}
          </div>
          {!(page?.userInformation?.pageHandle || '').trim() ? (
            <p className="validation-summary">Create your page handle in the profile image section before publishing any video.</p>
          ) : null}
          <ErrorMessage>{videoActionError}</ErrorMessage>
          <StatusMessage>{videoActionSuccess}</StatusMessage>
          {page?.uploadedVideos?.length ? (
            <div className="video-list">
              <input
                ref={thumbnailInputRef}
                aria-label="Choose a thumbnail image"
                hidden
                type="file"
                accept="image/png,image/jpeg,.jpg,.jpeg"
                onChange={(event) => {
                  const selectedVideo = page.uploadedVideos.find((item) => item.videoId === pendingThumbnailVideoIdRef.current);
                  const file = event.target.files?.[0] || null;
                  if (!file) {
                    pendingThumbnailVideoIdRef.current = '';
                    setThumbnailUploadVideoId('');
                    return;
                  }

                  if (selectedVideo) {
                    handleThumbnailReplacement(selectedVideo, file);
                  }
                }}
              />
              {page.uploadedVideos.map((video) => (
                <div className="video-list-entry" key={video.videoId} role="group" aria-label={`Manage ${video.videoName}`}>
                <div className="video-list-item">
                  <div
                    className="video-list-thumbnail video-list-thumbnail-clickable"
                    role="button"
                    tabIndex={0}
                    aria-label={`Upload a new thumbnail for ${video.videoName}`}
                    onClick={() => {
                      pendingThumbnailVideoIdRef.current = video.videoId;
                      thumbnailInputRef.current?.click();
                    }}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        pendingThumbnailVideoIdRef.current = video.videoId;
                        thumbnailInputRef.current?.click();
                      }
                    }}
                  >
                    {video.thumbnailUrl ? (
                      <img src={video.thumbnailUrl} alt={`${video.videoName} thumbnail`} />
                    ) : (
                      <div className="video-list-thumbnail-fallback">PNG</div>
                    )}
                    <div className="thumbnail-hover-copy">
                      {thumbnailUploadVideoId === video.videoId ? 'Uploading thumbnail...' : 'Click here to upload a new thumbnail picture'}
                    </div>
                  </div>
                  <div className="video-list-copy">
                    {editingVideoId === video.videoId ? (
                      <div className="video-name-edit">
                        <input
                          aria-label={`Video name for ${video.videoName}`} autoFocus
                          value={editingVideoName}
                          onChange={(event) => setEditingVideoName(event.target.value)}
                        />
                        <div className="video-name-edit-actions">
                          <button
                            className="video-name-icon-button video-name-icon-confirm"
                            type="button"
                            aria-label="Save video name"
                            onClick={() => handleVideoNameSave(video.videoId)}
                            disabled={activeVideoId === video.videoId}
                          >
                            {activeVideoId === video.videoId ? '...' : '✓'}
                          </button>
                          <button
                            className="video-name-icon-button video-name-icon-cancel"
                            type="button"
                            aria-label="Cancel video name edit"
                            onClick={() => {
                              setEditingVideoId('');
                              setEditingVideoName('');
                            }}
                          >
                            ×
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="video-name-row">
                          <h3>{video.videoName}</h3>
                          <button
                            className="button button-secondary"
                            type="button"
                            id={`edit-video-${video.videoId}`}
                            onClick={() => {
                              nameEditReturnId.current = `edit-video-${video.videoId}`;
                              setEditingVideoId(video.videoId);
                              setEditingVideoName(video.videoName);
                            }}
                          >
                            Edit
                          </button>
                        </div>
                      </>
                    )}
                    <p><strong>File Name:</strong> {video.fileName || video.objectKey.split('/').pop()}</p>
                    <p><strong>Uploaded:</strong> {formatDateTime(video.dateUploaded)}</p>
                    <p><strong>Published:</strong> {video.isPublished ? formatDateTime(video.datePublished) : 'No'}</p>
                    <p><strong>Status:</strong> {video.isPublished ? 'Published' : 'Draft'}</p>
                  </div>
                  <div className="video-list-actions">
                    <button
                      className={`button ${video.isPublished ? 'button-secondary' : 'button-primary'}`}
                      type="button"
                      onClick={() => openVideoActionModal(video.isPublished ? 'unpublish' : 'publish', video)}
                      disabled={activeVideoId === video.videoId || (!video.isPublished && !(page?.userInformation?.pageHandle || '').trim())}
                      title={!video.isPublished && !(page?.userInformation?.pageHandle || '').trim() ? 'Create a page handle before publishing this video.' : undefined}
                    >
                      {activeVideoId === video.videoId
                        ? (video.isPublished ? 'Unpublishing...' : 'Publishing...')
                        : (video.isPublished ? 'Unpublish' : 'Publish')}
                    </button>
                    <button
                      className="button button-danger"
                      type="button"
                      onClick={() => openVideoActionModal('delete', video)}
                      disabled={activeVideoId === video.videoId}
                    >
                      {activeVideoId === video.videoId ? 'Deleting...' : 'Delete'}
                    </button>
                  </div>
                </div>
                <VideoAccessibilityEditor video={video} onSaved={(updated) => setPage((current) => ({ ...current,
                  uploadedVideos: current.uploadedVideos.map((item) => item.videoId === updated.videoId ? updated : item)
                }))} />
                </div>
              ))}
            </div>
          ) : (
            <p className="support-copy">Your uploaded videos will appear here after you add them.</p>
          )}
        </article>
      </section>

      {profileCropState ? (
        <Modal className="profile-crop-modal" labelledBy="profile-crop-title" onClose={cancelProfileCrop}>
            <h2 id="profile-crop-title" tabIndex={-1}>Crop your profile image</h2>
            <p className="support-copy">Position the image inside the circle to preview how it will appear on your public page.</p>
            <div
              ref={profileCropStageRef}
              className="profile-crop-stage"
              onPointerDown={handleProfileCropPointerDown}
            >
              <img
                src={profileCropState.sourceUrl}
                alt="Crop preview"
                className="profile-crop-image"
                draggable="false"
                style={{
                  width: `${profileCropState.naturalWidth * profileCropState.baseScale * profileCropState.zoom / 280 * 100}%`,
                  height: `${profileCropState.naturalHeight * profileCropState.baseScale * profileCropState.zoom / 280 * 100}%`,
                  transform: `translate(${profileCropState.offsetX / (profileCropState.naturalWidth * profileCropState.baseScale * profileCropState.zoom) * 100}%, ${profileCropState.offsetY / (profileCropState.naturalHeight * profileCropState.baseScale * profileCropState.zoom) * 100}%)`
                }}
              />
              <div className="profile-crop-overlay" aria-hidden="true" />
            </div>
            <fieldset className="crop-position-controls">
              <legend>Move image without dragging</legend>
              <button className="button button-secondary" type="button" onClick={() => moveProfileCrop(-10, 0)}>Move left</button>
              <button className="button button-secondary" type="button" onClick={() => moveProfileCrop(10, 0)}>Move right</button>
              <button className="button button-secondary" type="button" onClick={() => moveProfileCrop(0, -10)}>Move up</button>
              <button className="button button-secondary" type="button" onClick={() => moveProfileCrop(0, 10)}>Move down</button>
            </fieldset>
            <label className="profile-crop-zoom-label" htmlFor="profileCropZoom">Zoom</label>
            <input
              id="profileCropZoom"
              type="range"
              min="1"
              max="2.5"
              step="0.01"
              value={profileCropState.zoom}
              onChange={(event) => updateProfileCropZoom(Number(event.target.value))}
            />
            <ErrorMessage>{profileImageError}</ErrorMessage>
            <div className="form-actions">
              <button
                className="button button-primary"
                type="button"
                onClick={() => confirmProfileImageCrop().catch((err) => setProfileImageError(err.message))}
              >
                Use This Crop
              </button>
              <button
                className="button button-secondary"
                type="button"
                onClick={cancelProfileCrop}
              >
                Cancel
              </button>
            </div>
        </Modal>
      ) : null}

      {videoModalState ? (
        <Modal labelledBy="video-action-title" onClose={() => setVideoModalState(null)}>
            <h2 id="video-action-title" tabIndex={-1}>{videoModalState.title}</h2>
            <p className="support-copy">{videoModalState.description}</p>
            <div className="form-actions">
              <button
                className={`button ${videoModalState.confirmClassName}`}
                type="button"
                onClick={() => executeVideoAction(videoModalState.action, videoModalState.video)}
                disabled={activeVideoId === videoModalState.video.videoId}
              >
                {activeVideoId === videoModalState.video.videoId ? 'Working...' : videoModalState.confirmLabel}
              </button>
              <button
                className="button button-secondary"
                type="button"
                data-initial-focus
                onClick={() => setVideoModalState(null)}
                disabled={activeVideoId === videoModalState.video.videoId}
              >
                Cancel
              </button>
            </div>
        </Modal>
      ) : null}
    </>
  );
}

function NotFoundPage() {
  const location = useLocation();

  return (
    <section className="hero-panel">
      <div className="eyebrow">Fallback page</div>
      <h1>Your requested page was not found.</h1>
      <p className="support-copy">
        We could not find <strong>{location.pathname}</strong>. Please return to the 67cast home
        page or open the video creator signup page.
      </p>
      <div className="hero-actions">
        <Link className="button button-primary" to="/">
          Back to home
        </Link>
        <Link className="button button-secondary" to="/signup">
          Open signup
        </Link>
      </div>
    </section>
  );
}

function ProtectedRoute({ children, isAuthenticated, isReady }) {
  if (!isReady) {
    return (
      <section className="form-card">
        <h1>Checking your login status</h1>
        <StatusMessage>Please wait.</StatusMessage>
      </section>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return children;
}

function ContentPage({ eyebrow, title, description, error, children }) {
  return (
    <>
      <section className="page-header">
        <div className="eyebrow">{eyebrow}</div>
        <h1>{title}</h1>
        <p className="support-copy">{description}</p>
        <ErrorMessage id="form-error">{error}</ErrorMessage>
      </section>
      <section className="form-card">{children}</section>
    </>
  );
}

export default App;
