// EMBERFALL — dialogue.js
// The survivor's voice: rotating barks, day intros and the intro story.
// Text only — no assets — shown as toasts and on the title screen.

import { SURVIVOR_BARKS, DAY_INTROS, DAY_NAMES, VICTORY_LINES } from './config.js';

export function createDialogue() {
  return {
    barkIndex: 0,
    barkTimer: 30,
    lastBark: '',
    introShown: false,
  };
}

// A bark every ~40s while playing, cycling through the survivor's lines.
export function updateDialogue(d, dt, isPlaying) {
  if (!isPlaying) return null;
  d.barkTimer -= dt;
  if (d.barkTimer > 0) return null;
  d.barkTimer = 34 + Math.random() * 22;
  d.barkIndex = (d.barkIndex + 1) % SURVIVOR_BARKS.length;
  d.lastBark = SURVIVOR_BARKS[d.barkIndex];
  return d.lastBark;
}

export function dayIntro(day) {
  const i = Math.max(0, Math.min(DAY_INTROS.length - 1, day - 1));
  return { name: DAY_NAMES[i], text: DAY_INTROS[i] };
}

export function victoryLine(score) {
  const i = score > 1500 ? 1 : score > 800 ? 0 : 2;
  return VICTORY_LINES[i];
}

// The opening story, shown line by line on the title screen.
export const INTRO_STORY = [
  'The storm took the ship at midnight.',
  'You wake on black sand, salt in your hair,',
  'an ember still burning in your pack —',
  'the last warm thing you own.',
  '',
  'Seven nights stand between you and rescue.',
  'Gather. Craft. Build. Survive.',
];

export function introStoryLine(t) {
  // Reveal one line every 2.2 seconds, looping gently.
  const idx = Math.floor(t / 2.2) % (INTRO_STORY.length + 2);
  return INTRO_STORY.slice(0, Math.min(idx, INTRO_STORY.length));
}
