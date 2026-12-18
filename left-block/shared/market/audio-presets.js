// Frontier Wrapped 2026 • v12. Seconds for ramps, Hz for cutoff.
// Track names must match the tracks array in audio-mixer.js.
window.FTAudioPresets = {
  master: 0.70,
  defaults: { fadeIn: 1, fadeOut: 1, lowpass: false, cutoff: 1500, filterIn: 1, filterOut: 1 },
  screens: {
    intro: { tracks: ['Reese bass', 'Hi-hats', 'Clap', 'Snare layer'] },
    winner: { tracks: ['Reese bass', 'Hi-hats', 'Clap', 'Snare layer'] },
    style: { tracks: ['Main chords', 'Reese bass', 'Hi-hats', 'Kick', 'Clap', 'Snare layer'], cutoff: 3692 },
    crates: { tracks: ['Main chords', 'Reese bass', 'Hi-hats', 'Kick', 'Clap', 'Snare layer'], cutoff: 597 },
    ranking: { tracks: ['Main chords', 'Reese bass', 'Hi-hats', 'Kick', 'Clap', 'Snare layer'] },
    return: { tracks: ['Main chords', 'Reese bass', 'Hi-hats', 'Kick', 'Clap', 'Snare layer'] },
    venues: { tracks: ['Main chords', 'Reese bass', 'Hi-hats', 'Kick', 'Clap', 'Snare layer'], fadeOut: 3.55 },
    token: { tracks: ['Arp', '808 bass', 'Hi-hats', 'Kick', 'Clap', 'Snare layer', 'Metal percs'], lowpass: true, cutoff: 1230 },
    volume: { tracks: ['Arp', '808 bass', 'Hi-hats', 'Kick', 'Clap', 'Snare layer'], cutoff: 7610 },
    rhythm: { tracks: ['Arp', 'Reese bass', 'Hi-hats', 'Snare layer', 'Pulse'], lowpass: true, cutoff: 2000, filterOut: 0.95 },
    leverage: { tracks: ['Arp', '808 bass', 'Hi-hats', 'Kick', 'Clap', 'Snare layer'], lowpass: true, cutoff: 2102 },
    rank: { tracks: ['Main chords', '808 bass', 'Hi-hats', 'Kick', 'Clap', 'Snare layer'] },
    recap: { tracks: ['Main chords', 'Reese bass', 'Hi-hats', 'Clap', 'Snare layer'] },
  },
};
