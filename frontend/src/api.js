const jsonHeaders = {
  'Content-Type': 'application/json'
};

async function parseResponse(response) {
  if (response.status === 204) {
    return null;
  }

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const errorMessage =
      payload?.errorMessage ||
      payload?.title ||
      'The request could not be completed.';
    throw new Error(errorMessage);
  }

  return payload;
}

export async function getRegistrationPage() {
  const response = await fetch('/api/content/registration', {
    credentials: 'include'
  });
  return parseResponse(response);
}

export async function getLoginPage() {
  const response = await fetch('/api/content/login', {
    credentials: 'include'
  });
  return parseResponse(response);
}

export async function registerUser(input) {
  const response = await fetch('/api/auth/register', {
    method: 'POST',
    headers: jsonHeaders,
    credentials: 'include',
    body: JSON.stringify(input)
  });
  return parseResponse(response);
}

export async function loginUser(input) {
  const response = await fetch('/api/auth/login', {
    method: 'POST',
    headers: jsonHeaders,
    credentials: 'include',
    body: JSON.stringify(input)
  });
  return parseResponse(response);
}

export async function verifyUser(input) {
  const response = await fetch('/api/auth/verify', {
    method: 'POST',
    headers: jsonHeaders,
    credentials: 'include',
    body: JSON.stringify(input)
  });
  return parseResponse(response);
}

export async function requestPasswordReset(input) {
  const response = await fetch('/api/auth/password-reset/request', {
    method: 'POST',
    headers: jsonHeaders,
    credentials: 'include',
    body: JSON.stringify(input)
  });
  return parseResponse(response);
}

export async function completePasswordReset(input) {
  const response = await fetch('/api/auth/password-reset/complete', {
    method: 'POST',
    headers: jsonHeaders,
    credentials: 'include',
    body: JSON.stringify(input)
  });
  return parseResponse(response);
}

export async function logoutUser() {
  const response = await fetch('/api/auth/logout', {
    method: 'POST',
    credentials: 'include'
  });
  return parseResponse(response);
}

export async function getAuthState() {
  const response = await fetch('/api/auth/me', {
    credentials: 'include'
  });
  return parseResponse(response);
}

export async function getDashboard() {
  const response = await fetch('/api/dashboard', {
    credentials: 'include'
  });
  return parseResponse(response);
}

export async function getPublicCreatorPage(pageHandle) {
  const response = await fetch(`/api/public/${encodeURIComponent(pageHandle)}`, {
    credentials: 'include'
  });

  if (response.status === 404) {
    return null;
  }

  return parseResponse(response);
}

export async function getPublicVideoPage(pageHandle, videoId) {
  const response = await fetch(`/api/public/${encodeURIComponent(pageHandle)}/videos/${encodeURIComponent(videoId)}`, {
    credentials: 'include'
  });

  if (response.status === 404) {
    return null;
  }

  return parseResponse(response);
}

export async function updateDashboardProfile(input) {
  const response = await fetch('/api/dashboard/profile', {
    method: 'PUT',
    headers: jsonHeaders,
    credentials: 'include',
    body: JSON.stringify(input)
  });
  return parseResponse(response);
}

export async function prepareProfileImageUpload(input) {
  const response = await fetch('/api/dashboard/profile-image/presign', {
    method: 'POST',
    headers: jsonHeaders,
    credentials: 'include',
    body: JSON.stringify(input)
  });

  return parseResponse(response);
}

export async function completeProfileImageUpload(input) {
  const response = await fetch('/api/dashboard/profile-image', {
    method: 'PUT',
    headers: jsonHeaders,
    credentials: 'include',
    body: JSON.stringify(input)
  });

  return parseResponse(response);
}

export async function prepareDashboardVideoUpload(input) {
  const response = await fetch('/api/dashboard/videos/presign', {
    method: 'POST',
    headers: jsonHeaders,
    credentials: 'include',
    body: JSON.stringify(input)
  });

  return parseResponse(response);
}

export async function completeDashboardVideoUpload(input) {
  const response = await fetch('/api/dashboard/videos', {
    method: 'POST',
    headers: jsonHeaders,
    credentials: 'include',
    body: JSON.stringify(input)
  });

  return parseResponse(response);
}

export async function updateVideoPublishStatus(videoId, isPublished) {
  const response = await fetch(`/api/dashboard/videos/${encodeURIComponent(videoId)}`, {
    method: 'PUT',
    headers: jsonHeaders,
    credentials: 'include',
    body: JSON.stringify({ isPublished })
  });

  return parseResponse(response);
}

export async function deleteVideo(videoId) {
  const response = await fetch(`/api/dashboard/videos/${encodeURIComponent(videoId)}`, {
    method: 'DELETE',
    credentials: 'include'
  });

  return parseResponse(response);
}

export async function updateVideoMetadata(videoId, input) {
  const response = await fetch(`/api/dashboard/videos/${encodeURIComponent(videoId)}/details`, {
    method: 'PUT',
    headers: jsonHeaders,
    credentials: 'include',
    body: JSON.stringify(input)
  });

  return parseResponse(response);
}

export async function prepareThumbnailUpload(videoId, input) {
  const response = await fetch(`/api/dashboard/videos/${encodeURIComponent(videoId)}/thumbnail/presign`, {
    method: 'POST',
    headers: jsonHeaders,
    credentials: 'include',
    body: JSON.stringify(input)
  });

  return parseResponse(response);
}

export async function completeThumbnailUpload(videoId, input) {
  const response = await fetch(`/api/dashboard/videos/${encodeURIComponent(videoId)}/thumbnail`, {
    method: 'PUT',
    headers: jsonHeaders,
    credentials: 'include',
    body: JSON.stringify(input)
  });

  return parseResponse(response);
}

export async function getLatestPublicVideos(signal) {
  const response = await fetch('/api/public/videos/latest', { signal, cache: 'no-store' });
  return parseResponse(response);
}
