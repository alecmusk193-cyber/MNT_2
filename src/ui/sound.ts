/** Âm báo ngắn tạo bằng WebAudio, không cần file âm thanh. Mặc định tắt. */
export type Cue = 'pick' | 'commit' | 'twist' | 'right' | 'wrong' | 'finish';

// Mỗi nốt: tần số (Hz), lúc bắt đầu và độ dài (giây).
const NOTES: Record<Cue, [number, number, number][]> = {
  pick: [[660, 0, 0.05]],
  commit: [[440, 0, 0.07], [587, 0.07, 0.1]],
  twist: [[392, 0, 0.12], [370, 0.14, 0.18]],
  right: [[587, 0, 0.09], [784, 0.09, 0.16]],
  wrong: [[330, 0, 0.12], [277, 0.12, 0.18]],
  finish: [[523, 0, 0.1], [659, 0.1, 0.1], [784, 0.2, 0.24]],
};

let ctx: AudioContext | null = null;

export function play(cue: Cue) {
  try {
    ctx ??= new AudioContext();
    void ctx.resume();
    for (const [hz, at, len] of NOTES[cue]) {
      const osc = ctx.createOscillator(), gain = ctx.createGain(), t = ctx.currentTime + at;
      osc.type = 'triangle';
      osc.frequency.value = hz;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.12, t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + len);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + len + 0.02);
    }
  } catch { /* Máy không phát được âm thì chơi không tiếng. */ }
}
