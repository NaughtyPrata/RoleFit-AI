/**
 * effect.midi_player
 * Plays MIDI files through Web Audio API with piano soundfont and reverb.
 */
"use strict";

import MidiPlayer from "midi-player-js";
import Soundfont from "soundfont-player";

let audioCtx = null;
let instrument = null;
let player = null;
let activeNotes = new Map();
let loaded = false;
let gainNode = null;
let currentFile = null;

const INSTRUMENT_NAME = "acoustic_grand_piano";
const VOLUME = 0.55;
const REVERB_SECONDS = 1.8;

async function pickRandomMidi() {
  const res = await fetch("/api/music");
  const data = await res.json();
  if (!data.ok || !data.files.length) return null;
  return data.files[Math.floor(Math.random() * data.files.length)];
}

async function createReverb(ctx, duration) {
  const sampleRate = ctx.sampleRate;
  const length = sampleRate * duration;
  const impulse = ctx.createBuffer(2, length, sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const data = impulse.getChannelData(ch);
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 2.2);
    }
  }
  const convolver = ctx.createConvolver();
  convolver.buffer = impulse;
  return convolver;
}

async function initAudio() {
  if (loaded) return;

  audioCtx = new (window.AudioContext || window.webkitAudioContext)();

  gainNode = audioCtx.createGain();
  gainNode.gain.value = VOLUME;

  const reverb = await createReverb(audioCtx, REVERB_SECONDS);
  const dryGain = audioCtx.createGain();
  const wetGain = audioCtx.createGain();
  dryGain.gain.value = 0.7;
  wetGain.gain.value = 0.3;

  gainNode.connect(dryGain);
  gainNode.connect(reverb);
  reverb.connect(wetGain);
  dryGain.connect(audioCtx.destination);
  wetGain.connect(audioCtx.destination);

  instrument = await Soundfont.instrument(audioCtx, INSTRUMENT_NAME, {
    gain: 1,
    destination: gainNode,
  });

  loaded = true;
}

async function loadMidi(filename) {
  if (player) {
    player.stop();
    activeNotes.forEach((n) => {
      try {
        n.stop();
      } catch {}
    });
    activeNotes.clear();
  }

  const midiUrl = `/music/${encodeURIComponent(filename)}`;
  const res = await fetch(midiUrl);
  const buf = await res.arrayBuffer();

  player = new MidiPlayer.Player();
  player.on("midiEvent", (event) => {
    if (!instrument) return;
    if (event.name === "Note on" && event.velocity > 0) {
      const note = instrument.play(event.noteName, audioCtx.currentTime, {
        gain: (event.velocity / 127) * 0.9,
        duration: 4,
      });
      activeNotes.set(event.noteNumber, note);
    } else if (
      event.name === "Note off" ||
      (event.name === "Note on" && event.velocity === 0)
    ) {
      const note = activeNotes.get(event.noteNumber);
      if (note) {
        note.stop();
        activeNotes.delete(event.noteNumber);
      }
    }
  });

  player.on("endOfFile", () => {
    player.stop();
    player.play();
  });

  player.loadArrayBuffer(buf);
  currentFile = filename;
}

async function play() {
  await initAudio();
  if (audioCtx.state === "suspended") {
    await audioCtx.resume();
  }

  const file = await pickRandomMidi();
  if (!file) return;
  await loadMidi(file);
  console.log(`[midi] Now playing: ${file}`);
  player.play();
}

function stop() {
  if (!player) return;
  player.stop();
  activeNotes.forEach((note) => {
    try {
      note.stop();
    } catch {}
  });
  activeNotes.clear();
}

export { play, stop };
