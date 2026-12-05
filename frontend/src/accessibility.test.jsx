import React, { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import axe from 'axe-core';
import App from './App';
import { Modal } from './Accessibility';
import * as api from './api';

vi.mock('./api', () => ({
  getLatestPublicVideos: vi.fn(), getAuthState: vi.fn(), getLoginPage: vi.fn(), getRegistrationPage: vi.fn(),
  getDashboard: vi.fn(), getPublicCreatorPage: vi.fn(), getPublicVideoPage: vi.fn(),
  loginUser: vi.fn(), registerUser: vi.fn(), requestPasswordReset: vi.fn(),
  updateVideoMetadata: vi.fn(), logoutUser: vi.fn()
}));
const video = { videoId: 'demo', videoName: 'A captioned example', objectKey: 'example.mp4',
  captionsVtt: 'WEBVTT\n\n00:00.000 --> 00:02.000\nHello, everyone.\n', captionsLanguage: 'en',
  transcript: 'A presenter waves and says hello, everyone.', audioDescriptionUrl: 'https://example.com/described.mp4' };
function show(path) { return render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>); }
async function assertAxe() {
  const results = await axe.run(document.body, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] },
    rules: { 'color-contrast': { enabled: false } } });
  expect(results.violations.map(({ id, nodes }) => ({ id, targets: nodes.map((n) => n.target) }))).toEqual([]);
}
beforeEach(() => {
  vi.clearAllMocks();
  api.getLatestPublicVideos.mockResolvedValue({ videos: [] });
  api.getAuthState.mockResolvedValue({ isAuthenticated: false });
  api.getLoginPage.mockResolvedValue({ title: 'Member login', description: 'Sign in.' });
  api.getRegistrationPage.mockResolvedValue({ title: 'Video creator signup', description: 'Create an account.' });
  api.getPublicCreatorPage.mockResolvedValue({ creatorName: 'Example creator', pageHandle: 'example', videos: Array.from({ length: 8 }, (_, i) => ({ ...video, videoId: `demo-${i}`, videoName: `Video ${i + 1}` })) });
  api.getPublicVideoPage.mockResolvedValue({ creatorName: 'Example creator', pageHandle: 'example', video, playbackUrl: 'https://example.com/example.mp4' });
  api.getDashboard.mockResolvedValue({ title: 'Your dashboard', userInformation: { name: 'Example Creator', emailAddress: 'creator@example.com', phoneNumber: '2025550100', pageHandle: 'example' }, uploadedVideos: [video] });
});
afterEach(cleanup);

describe('WCAG semantics and interaction regressions', () => {
  for (const path of ['/', '/signup', '/login', '/verify', '/reset-password', '/@example', '/@example/demo']) {
    it(`has labelled controls and no automated WCAG violations at ${path}`, async () => {
      show(path);
      await waitFor(() => expect(document.title).toContain('67cast'));
      await assertAxe();
      expect(screen.getByRole('link', { name: 'Skip to main content' }).getAttribute('href')).toBe('#main-content');
      expect(screen.getByRole('main').tabIndex).toBe(-1);
    });
  }
  it('shows latest public videos with accessible watch and creator links on the home page', async () => {
    api.getLatestPublicVideos.mockResolvedValue({ videos: [{ videoId: 'latest', videoName: 'The newest video', creatorName: 'Example Creator', pageHandle: 'example', datePublished: '2026-12-05T15:00:00Z', thumbnailUrl: 'https://example.com/thumbnail.png' }] });
    show('/');
    await screen.findByRole('heading', { name: 'The newest video' });
    const section = screen.getByRole('region', { name: 'Latest public videos' });
    expect(within(section).getByRole('link', { name: /The newest video/ }).getAttribute('href')).toBe('/@example/latest');
    expect(within(section).getByRole('link', { name: /Example Creator/ }).getAttribute('href')).toBe('/@example');
    await assertAxe();
  });
  it('announces the empty home-page feed without showing placeholder videos', async () => {
    show('/');
    await screen.findByText('No public videos yet. Check back soon for new videos from our creators.');
    const section = screen.getByRole('region', { name: 'Latest public videos' });
    expect(within(section).queryAllByRole('article')).toHaveLength(0);
  });
  it('allows retrying a failed home-page feed request', async () => {
    api.getLatestPublicVideos.mockRejectedValueOnce(new Error('Unavailable')).mockResolvedValueOnce({ videos: [] });
    show('/');
    await screen.findByRole('alert');
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await screen.findByText('No public videos yet. Check back soon for new videos from our creators.');
    expect(api.getLatestPublicVideos).toHaveBeenCalledTimes(2);
  });
  it('moves focus and updates the title after SPA navigation', async () => {
    show('/');
    await userEvent.click(screen.getByRole('link', { name: 'Login' }));
    await waitFor(() => expect(document.title).toBe('Member login | 67cast'));
    expect(document.activeElement).toBe(screen.getByRole('main'));
  });
  it('focuses the reset email, announces errors, and returns focus on Escape', async () => {
    show('/login');
    const opener = await screen.findByRole('button', { name: 'Reset password' });
    await userEvent.click(opener);
    const dialog = screen.getByRole('dialog', { name: 'Reset password' });
    expect(document.activeElement).toBe(within(dialog).getByLabelText('Email Address'));
    await assertAxe();
    api.requestPasswordReset.mockRejectedValueOnce(new Error('Please try again later.'));
    await userEvent.type(within(dialog).getByLabelText('Email Address'), 'creator@example.com');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Submit' }));
    const error = await screen.findByRole('alert');
    expect(document.activeElement).toBe(error);
    fireEvent(dialog, new Event('cancel', { cancelable: true }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(opener);
  });
  it('opens the share dialog from keyboard-accessible controls and announces copying', async () => {
    show('/@example');
    const button = await screen.findByRole('button', { name: 'Share: Video 1' });
    await userEvent.click(button);
    const dialog = screen.getByRole('dialog', { name: 'Share Video 1' });
    expect(document.activeElement).toBe(within(dialog).getByRole('heading'));
    await assertAxe();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Copy URL' }));
    await waitFor(() => expect(within(dialog).getByRole('status').textContent).toBe('Video link copied.'));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Close' }));
    expect(document.activeElement).toBe(button);
  });
  it('loads more creator videos without scrolling', async () => {
    show('/@example');
    const load = await screen.findByRole('button', { name: 'Load more videos' });
    expect(screen.getAllByRole('article')).toHaveLength(6);
    await userEvent.click(load);
    expect(screen.getAllByRole('article')).toHaveLength(8);
    expect(screen.getByRole('status').textContent).toBe('Showing 8 of 8 videos.');
  });
  it('exposes captions, a readable transcript and an audio-described version', async () => {
    show('/@example/demo');
    const transcript = await screen.findByText('Video transcript');
    await userEvent.click(transcript);
    expect(screen.getByText(video.transcript)).toBeTruthy();
    const track = document.querySelector('track');
    expect(track.getAttribute('kind')).toBe('captions');
    expect(track.getAttribute('srclang')).toBe('en');
    expect(track.getAttribute('src')).toBe('blob:test-captions');
    expect(screen.getByRole('link', { name: 'Watch the audio-described version' }).href).toBe(video.audioDescriptionUrl);
  });
  it('announces and associates password errors with their fields', async () => {
    show('/signup');
    await userEvent.type(screen.getByLabelText('Name'), 'Example Creator');
    await userEvent.type(screen.getByLabelText('Email'), 'creator@example.com');
    await userEvent.type(screen.getByLabelText('Phone Number'), '2025550100');
    await userEvent.type(screen.getByLabelText('Password', { exact: true }), 'weak');
    await userEvent.type(screen.getByLabelText('Confirm Password'), 'weak');
    await userEvent.click(screen.getByRole('button', { name: 'Create account' }));
    const error = screen.getByRole('alert');
    expect(document.activeElement).toBe(error);
    expect(screen.getByLabelText('Password', { exact: true }).getAttribute('aria-invalid')).toBe('true');
    expect(screen.getByLabelText('Password', { exact: true }).getAttribute('aria-describedby')).toContain(error.id);
  });
  it('has accessible upload and metadata controls on the authenticated dashboard', async () => {
    api.getAuthState.mockResolvedValue({ isAuthenticated: true, user: { name: 'Example Creator' } });
    show('/dashboard');
    await screen.findByRole('heading', { name: 'Your dashboard' });
    await userEvent.click(screen.getByRole('button', { name: 'Add Video' }));
    expect(screen.getByRole('group', { name: 'Video upload' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Search your computer' })).toBeTruthy();
    await userEvent.click(screen.getByText(`Accessibility details for ${video.videoName}`));
    await assertAxe();
    api.updateVideoMetadata.mockResolvedValue({ uploadedVideo: video });
    await userEvent.click(screen.getByRole('button', { name: 'Save accessibility details' }));
    await screen.findByText('Video accessibility details saved.');
    expect(api.updateVideoMetadata).toHaveBeenCalledWith('demo', expect.objectContaining({ captionsVtt: video.captionsVtt, transcript: video.transcript }));
  });
  it('lets creators position a crop using buttons instead of dragging', async () => {
    api.getAuthState.mockResolvedValue({ isAuthenticated: true, user: { name: 'Example Creator' } });
    const OriginalImage = globalThis.Image;
    globalThis.Image = class {
      naturalWidth = 560; naturalHeight = 280;
      set src(value) { queueMicrotask(() => this.onload()); }
    };
    try {
      show('/dashboard');
      await screen.findByRole('heading', { name: 'Your dashboard' });
      fireEvent.change(screen.getByLabelText('Choose a profile image'), { target: { files: [new File(['image'], 'profile.png', { type: 'image/png' })] } });
      const dialog = await screen.findByRole('dialog', { name: 'Crop your profile image' });
      const image = within(dialog).getByAltText('Crop preview');
      const before = image.style.transform;
      await userEvent.click(within(dialog).getByRole('button', { name: 'Move left' }));
      expect(image.style.transform).not.toBe(before);
      await assertAxe();
      await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
      expect(screen.queryByRole('dialog')).toBeNull();
      expect(URL.revokeObjectURL).toHaveBeenCalled();
    } finally { globalThis.Image = OriginalImage; }
  });
  it('initially focuses the safe action in confirmation dialogs', async () => {
    function Fixture() {
      const [open, setOpen] = useState(false);
      return <><button onClick={() => setOpen(true)}>Open</button>{open ? <Modal labelledBy="confirm-title" onClose={() => setOpen(false)}>
        <h2 id="confirm-title" tabIndex={-1}>Delete video</h2><button>Delete</button><button data-initial-focus onClick={() => setOpen(false)}>Cancel</button>
      </Modal> : null}</>;
    }
    render(<Fixture />);
    await userEvent.click(screen.getByRole('button', { name: 'Open' }));
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Cancel' }));
  });
});
