"""Time every spoken word of the page intros, so the captions can light up each word as it is said.

  python tools/align_tours.py <folder with home.wav, cars.wav, ...> [name ...]

Reads src/tours/scripts.json and writes public/tours/<name>.m4a and src/tours/timings.json.
Needs: torch, transformers, numpy, ffmpeg. The model (facebook/wav2vec2-base-960h) listens for the exact script,
so the times are good to about 20 ms.
"""
import json
import os
import re
import subprocess
import sys

import numpy as np
import torch
from transformers import Wav2Vec2ForCTC, Wav2Vec2Processor

RATE = 16000
PACE = 172  # words a minute
GAP = 0.42  # seconds between lines
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))


def pcm(path, rate=RATE):
    cmd = ['ffmpeg', '-v', 'error', '-i', path, '-f', 'f32le', '-ac', '1', '-ar', str(rate), '-']
    return np.frombuffer(subprocess.run(cmd, capture_output=True, check=True).stdout, dtype=np.float32).copy()


def viterbi(logp, tokens, blank):
    """Best path of the known letters through the sound (CTC forced alignment). Returns first and last frame per token."""
    T, S = logp.shape[0], 2 * len(tokens) + 1
    lab = np.full(S, blank)
    lab[1::2] = tokens
    score = np.full(S, -np.inf)
    score[0], score[1] = logp[0, blank], logp[0, lab[1]]
    back = np.zeros((T, S), dtype=np.int8)
    for t in range(1, T):
        stay, one = score, np.concatenate([[-np.inf], score[:-1]])
        two = np.concatenate([[-np.inf, -np.inf], score[:-2]])
        ok = np.zeros(S, bool)
        ok[3::2] = lab[3::2] != lab[1:-2:2]
        two = np.where(ok, two, -np.inf)
        all3 = np.stack([stay, one, two])
        back[t] = all3.argmax(0)
        score = all3.max(0) + logp[t, lab]
    s = int(S - 1) if score[S - 1] > score[S - 2] else S - 2
    path = [s]
    for t in range(T - 1, 0, -1):
        s -= int(back[t, s])
        path.append(s)
    path = np.array(path[::-1])
    return [(np.where(path == 2 * i + 1)[0][0], np.where(path == 2 * i + 1)[0][-1]) for i in range(len(tokens))]


def main():
    src = sys.argv[1]
    scripts = json.load(open(os.path.join(ROOT, 'src/tours/scripts.json'), encoding='utf-8'))
    out_json = os.path.join(ROOT, 'src/tours/timings.json')
    timings = json.load(open(out_json, encoding='utf-8')) if os.path.exists(out_json) else {}
    os.makedirs(os.path.join(ROOT, 'public/tours'), exist_ok=True)
    proc = Wav2Vec2Processor.from_pretrained('facebook/wav2vec2-base-960h')
    model = Wav2Vec2ForCTC.from_pretrained('facebook/wav2vec2-base-960h').eval()
    vocab = proc.tokenizer.get_vocab()
    for name in sys.argv[2:] or list(scripts):
        wav = os.path.join(src, name + '.wav')
        if not os.path.exists(wav):
            print('missing', name)
            continue
        x = pcm(wav)
        with torch.no_grad():
            logits = model(torch.tensor((x - x.mean()) / (x.std() + 1e-7))[None]).logits[0]
        logp = torch.log_softmax(logits, -1).numpy()
        sec = len(x) / RATE / logp.shape[0]
        words, tokens, owner = [], [], []
        for li, line in enumerate(scripts[name]['lines']):
            for w in line['text'].split():
                letters = re.sub(r"[^A-Z']", '', w.upper())
                assert letters, f'{name}: write "{w}" as a word'
                if tokens:
                    tokens.append(vocab['|'])
                    owner.append(-1)
                tokens += [vocab[c] for c in letters]
                owner += [len(words)] * len(letters)
                words.append([w, li])
        spans = viterbi(logp, np.array(tokens), vocab['<pad>'])
        at = []
        for i in range(len(words)):
            idx = [k for k, o in enumerate(owner) if o == i]
            at.append([spans[idx[0]][0] * sec, (spans[idx[-1]][1] + 1) * sec])
        conf = float(np.mean([np.exp(logp[a:b + 1, t].max()) for (a, b), t in zip(spans, tokens)]))
        # A calm pace for people who read English as a second language: slow fast readers down a little and breathe between lines.
        rate = len(words) / (at[-1][1] - at[0][0]) * 60
        tempo = min(1.0, max(0.84, PACE / rate))
        hi = pcm(wav, rate=44100)
        parts, lines, clock = [np.zeros(int(0.15 * 44100), dtype=np.float32)], [], 0.15
        for li, line in enumerate(scripts[name]['lines']):
            idx = [i for i, w in enumerate(words) if w[1] == li]
            lo = max(at[idx[0]][0] - 0.10, (at[idx[0] - 1][1] + at[idx[0]][0]) / 2 if idx[0] else 0.0)
            up = min(at[idx[-1]][1] + 0.16, (at[idx[-1]][1] + at[idx[-1] + 1][0]) / 2 if idx[-1] + 1 < len(at) else len(x) / RATE)
            cut = hi[int(lo * 44100):int(up * 44100)].copy()
            fade = np.linspace(0, 1, 882, dtype=np.float32)
            cut[:882] *= fade
            cut[-882:] *= fade[::-1]
            off = clock * tempo - lo
            lines.append({'scene': line['scene'], 'words': [[words[i][0], (at[i][0] + off) / tempo, (at[i][1] + off) / tempo] for i in idx]})
            gap = np.zeros(int(GAP * 44100 * tempo), dtype=np.float32)
            parts += [cut, gap]
            clock += (len(cut) + len(gap)) / 44100 / tempo
        y = np.concatenate(parts)
        cmd = ['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', '44100', '-ac', '1', '-i', '-', '-af', f'atempo={tempo:.4f},loudnorm=I=-16:TP=-1.5:LRA=9,aresample=44100',
               '-ac', '1', '-c:a', 'aac', '-b:a', '80k', '-movflags', '+faststart', os.path.join(ROOT, 'public/tours', name + '.m4a')]
        subprocess.run(cmd, input=y.tobytes(), check=True)
        for ln in lines:
            ln['words'] = [[w, round(float(s), 2), round(float(e), 2)] for w, s, e in ln['words']]
            ln['start'], ln['end'] = ln['words'][0][1], ln['words'][-1][2]
        timings[name] = {'duration': round(clock, 2), 'lines': lines}
        print(f'{name:12} {clock:5.1f}s  read at {rate:3.0f}, now {rate * tempo:3.0f} words a minute  certainty {conf:.2f}', [ln['start'] for ln in lines])
    json.dump(timings, open(out_json, 'w', encoding='utf-8', newline='\n'), ensure_ascii=False, separators=(',', ':'))


if __name__ == '__main__':
    main()
