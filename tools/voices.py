"""Record every sentence the games say, with the Piper text-to-speech voices.

Run it with tools/voices.sh (it needs Node, Piper and ffmpeg, so it runs in
Docker). `python3 tools/voices.py --check phrases.json` only checks that every
sentence has its recording (no Piper needed); the GitHub Action runs that. Only new or changed sentences are recorded; recordings that are no
longer used are deleted.

Writes:
  audio/<lang>/<id>.mp3   one file per sentence
  js/voice-index.js       which file to play for each sentence (KG_VOICE)

To change a voice, edit VOICES below (names from
https://huggingface.co/rhasspy/piper-voices) and run tools/voices.sh again.
"""
import hashlib
import json
import re
import os
import subprocess
import sys
import tempfile
import urllib.request
import wave

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MODELS = os.environ.get("PIPER_MODELS", os.path.join(ROOT, ".piper-models"))
HF = "https://huggingface.co/rhasspy/piper-voices/resolve/main/"

# language: (voice, speaker id or None, speed: >1 is slower)
VOICES = {
    "en": ("en_US-amy-medium", None, 1.1),
    "es": ("es_ES-sharvard-medium", 1, 1.1),   # speaker 1 = F
    "nl": ("nl_NL-alex-medium", None, 1.1),
    "it": ("it_IT-paola-medium", None, 1.1),
}
BITRATE = "40k"

# Letters the voices say wrongly, rewritten only for the recording
# (the text on screen stays the same). Checked with PiperVoice.phonemize().
SPOKEN = {
    "en": [(r"^A\b", "Eh")],      # "A is for apple": the voice reads A as "uh"
    "es": [(r"\bY\b", "ye")],      # Y is read as "i"
    "nl": [(r"^S\b", "Es")],      # "S van slak": the voice reads S as "s"
}


def model_path(name):
    lang, rest = name.split("-", 1)
    speaker, quality = rest.rsplit("-", 1)
    family = lang.split("_")[0]
    base = "%s%s/%s/%s/%s/%s" % (HF, family, lang, speaker, quality, name)
    os.makedirs(MODELS, exist_ok=True)
    onnx = os.path.join(MODELS, name + ".onnx")
    for url, dest in ((base + ".onnx", onnx), (base + ".onnx.json", onnx + ".json")):
        if not os.path.exists(dest):
            print("downloading", url)
            urllib.request.urlretrieve(url, dest + ".part")
            os.rename(dest + ".part", dest)
    return onnx


def clip_id(voice, speaker, speed, text):
    h = hashlib.sha1(("%s|%s|%s|%s|%s" % (voice, speaker, speed, BITRATE, text)).encode("utf-8"))
    return h.hexdigest()[:12]


def encode(wav, mp3):
    # trim the silence Piper leaves around the speech, keep a tiny tail
    trim = ("silenceremove=start_periods=1:start_threshold=-45dB,areverse,"
            "silenceremove=start_periods=1:start_threshold=-45dB,areverse,"
            "apad=pad_dur=0.04")
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", wav, "-af", trim,
                    "-ac", "1", "-ar", "22050", "-b:a", BITRATE, mp3], check=True)


def spoken_text(lang, text):
    for pattern, repl in SPOKEN.get(lang, []):
        text = re.sub(pattern, repl, text)
    return text


def read_index():
    path = os.path.join(ROOT, "js", "voice-index.js")
    if not os.path.exists(path):
        return {}
    src = open(path, encoding="utf-8").read()
    return json.loads(src[src.index("=") + 1:].strip().rstrip(";"))


def check(phrases):
    """Check that every sentence has its recording, without recording anything.
    Used by the GitHub Action; exits with 1 if anything is missing."""
    index = read_index()
    problems = []
    for lang, sentences in sorted(phrases.items()):
        if lang not in VOICES:
            problems.append("%s: no voice configured in VOICES (tools/voices.py)" % lang)
            continue
        name, speaker, speed = VOICES[lang]
        missing = []
        for key, text in sorted(sentences.items()):
            cid = clip_id(name, speaker, speed, spoken_text(lang, text))
            mp3 = os.path.join(ROOT, "audio", lang, cid + ".mp3")
            if index.get(lang, {}).get(key) != cid or not os.path.exists(mp3):
                missing.append(text)
        if missing:
            problems.append("%s: %d of %d sentences have no up-to-date recording, e.g. %s"
                            % (lang, len(missing), len(sentences),
                               ", ".join('"%s"' % t for t in missing[:5])))
        else:
            print("%s: all %d sentences recorded" % (lang, len(sentences)))
    if problems:
        print()
        for p in problems:
            print("MISSING  " + p)
        print("""
The recorded voice is out of date: some sentences the games say have no
recording (new or changed text, or a changed voice). To fix it, on a
computer with Docker:

    sh tools/voices.sh
    git add audio js/voice-index.js
    git commit -m "Record new sentences"
    git push

Only the missing sentences are recorded (a few seconds each).""")
        sys.exit(1)


def main():
    if len(sys.argv) > 2 and sys.argv[1] == "--check":
        check(json.load(open(sys.argv[2], encoding="utf-8")))
        return

    from piper import PiperVoice, SynthesisConfig

    phrases = json.load(open(sys.argv[1], encoding="utf-8"))
    # optional: only record these languages (and don't write the index), so
    # several languages can be recorded in parallel
    only = sys.argv[2].split(",") if len(sys.argv) > 2 else None
    index = {}
    total_new = 0
    for lang, sentences in sorted(phrases.items()):
        if only and lang not in only:
            continue
        if lang not in VOICES:
            print("no voice configured for", lang, "- skipped")
            continue
        name, speaker, speed = VOICES[lang]
        out_dir = os.path.join(ROOT, "audio", lang)
        os.makedirs(out_dir, exist_ok=True)
        voice = None
        cfg = SynthesisConfig(speaker_id=speaker, length_scale=speed)
        index[lang] = {}
        keep = set()
        new = 0
        for key, text in sorted(sentences.items()):
            text = spoken_text(lang, text)
            cid = clip_id(name, speaker, speed, text)
            mp3 = os.path.join(out_dir, cid + ".mp3")
            index[lang][key] = cid
            keep.add(cid + ".mp3")
            if os.path.exists(mp3):
                continue
            if voice is None:
                voice = PiperVoice.load(model_path(name))
            with tempfile.NamedTemporaryFile(suffix=".wav") as tmp:
                with wave.open(tmp.name, "wb") as wf:
                    voice.synthesize_wav(text, wf, syn_config=cfg)
                encode(tmp.name, mp3)
            new += 1
        stale = [f for f in os.listdir(out_dir) if f not in keep]
        for f in stale:
            os.remove(os.path.join(out_dir, f))
        total_new += new
        print("%s: %d sentences, %d recorded, %d removed (%s)" % (lang, len(sentences), new, len(stale), name))

    if only:
        return
    with open(os.path.join(ROOT, "js", "voice-index.js"), "w", encoding="utf-8") as f:
        f.write("/* GENERATED by tools/voices.py - do not edit by hand.\n"
                "   Recorded sentence -> audio/<lang>/<id>.mp3 */\n")
        f.write("window.KG_VOICE = ")
        json.dump(index, f, ensure_ascii=False, separators=(",", ":"), sort_keys=True)
        f.write(";\n")
    print("done, %d new recordings" % total_new)


if __name__ == "__main__":
    main()
