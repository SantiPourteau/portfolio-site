// The sample clip of the page, for visitors without a camera or who prefer not to use it.
// The people in it are synthetic (README.md, test-assets/people-video.json). The same clip in two
// encodings, because some browsers cannot decode H.264. scripts/export.mjs publishes both.
export const SAMPLE_CLIPS = [
  { path: 'test-assets/people-video.mp4', type: 'video/mp4; codecs="avc1.42E01E"' },
  { path: 'test-assets/people-video.webm', type: 'video/webm; codecs="vp9"' },
];

/**
 * The first encoding the browser says it can play, or the first one if it claims none.
 * @param {(type: string) => string} canPlayType as HTMLMediaElement.canPlayType
 */
export const sampleClip = (canPlayType) => (SAMPLE_CLIPS.find(({ type }) => canPlayType(type) !== '') ?? SAMPLE_CLIPS[0]).path;
