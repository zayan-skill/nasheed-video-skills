#!/usr/bin/env python3
"""Build nasheed-ace-step-kaggle.ipynb (nbformat) dari songs.json di folder ini.

Sumber terverifikasi 28 Nov 2026:
- ACE-Step 1.5 repo: https://github.com/ACE-Step/ACE-Step-1.5 (install = git clone + uv sync)
- Vocals LoRA: https://huggingface.co/TTS-AGI/acestep-vocals-lora
  (root: adapter_config.json + adapter_model.safetensors; repo total 2,59 GB incl. varian)
- API: acestep.handler.AceStepHandler / acestep.llm_inference.LLMHandler /
  acestep.inference.GenerationParams, GenerationConfig, generate_music
- Model downloader: acestep.model_downloader.ensure_main_model / ensure_dit_model
"""
# v16: BATCH — N lagu sekaligus dalam satu sesi Kaggle (resep v14/v15: guidance 9.0, Demucs via uv pip, LoRA off); daftar lagu dibaca dari songs.json (slug, title, lyrics, vocal_language, duration, seed)
import json
import os
import re

import nbformat as nbf

STUDIO = os.path.dirname(os.path.abspath(__file__))
SONGS_JSON = os.environ.get("NASHEED_SONGS_JSON", os.path.join(STUDIO, "songs.json"))
OUT = os.environ.get("NASHEED_OUT", os.path.join(STUDIO, "nasheed-ace-step-kaggle.ipynb"))
_songs_doc = json.load(open(SONGS_JSON, encoding="utf-8"))
SONGS = _songs_doc["songs"] if isinstance(_songs_doc, dict) else _songs_doc
assert isinstance(SONGS, list) and 1 <= len(SONGS) <= 8, "songs.json harus berisi 1-8 lagu"
for _s in SONGS:
    assert re.match(r"^[a-z0-9][a-z0-9-]*$", _s["slug"]), "slug tidak valid: %r" % _s.get("slug")
    assert str(_s["lyrics"]).strip(), "lirik kosong untuk slug %s (isi dulu songs.json)" % _s["slug"]
    assert len(_s["lyrics"]) <= 4096, "lirik %s melebihi 4096 karakter" % _s["slug"]
    assert 60 <= int(_s["duration"]) <= 180, "durasi %s di luar 60-180 dtk" % _s["slug"]
    assert _s["vocal_language"] in ("ar", "en", "unknown"), "vocal_language tidak valid: %s" % _s["slug"]
    assert isinstance(_s["seed"], int), "seed harus int untuk %s" % _s["slug"]
assert len({s["slug"] for s in SONGS}) == len(SONGS), "slug lagu harus unik"

DL_SCRIPT = '''#!/usr/bin/env python3
# Download bobot ACE-Step 1.5 + Vocals LoRA. Gagal keras kalau ada yang gagal.
# HEMAT DISK (sesi Kaggle cuma 21 GB): model utama diunduh SELEKTIF tanpa DiT turbo
# (~4,7 GB, tidak dipakai). Handler ACE-Step mewajibkan keempat komponen model utama
# "ada" (check_main_model_exists); karena turbo tidak pernah di-load (generate memakai
# DiT base), folder turbo diisi placeholder model.safetensors agar cek itu lolos.
# File placeholder itu TIDAK PERNAH dibaca/di-load oleh notebook ini.
import os, shutil, sys
REPO = "/kaggle/working/ACE-Step-1.5"
CKPT = os.path.join(REPO, "checkpoints")
# v4: kernel notebook Kaggle menyetel MPLBACKEND=module://matplotlib_inline.backend_inline;
# nilai itu DITOLAK matplotlib di dalam venv (v3 gagal di generate karenanya).
# 'Agg' adalah backend headless yang didukung — setel sebelum import apa pun.
os.environ["MPLBACKEND"] = "Agg"
os.chdir(REPO)
sys.path.insert(0, REPO)
from acestep.model_downloader import ensure_main_model, ensure_dit_model
from huggingface_hub import snapshot_download

WEIGHT_FILES = ("model.safetensors", "model.safetensors.index.json", "pytorch_model.bin",
                "pytorch_model.bin.index.json", "diffusion_pytorch_model.safetensors",
                "diffusion_pytorch_model.safetensors.index.json", "diffusion_pytorch_model.bin",
                "diffusion_pytorch_model.bin.index.json")

def free_gb(p):
    return shutil.disk_usage(p).free / 1e9

def contains_weights(d):
    return os.path.isdir(d) and any(os.path.isfile(os.path.join(d, f)) for f in WEIGHT_FILES)

print("Disk bebas sebelum download: %.1f GB" % free_gb(REPO))

print("\\n[1/4] Model utama SELEKTIF (VAE + text encoder + LM 1.7B, tanpa DiT turbo) ...")
snapshot_download(repo_id="ACE-Step/Ace-Step1.5", local_dir=CKPT,
                  allow_patterns=["vae/*", "Qwen3-Embedding-0.6B/*", "acestep-5Hz-lm-1.7B/*"])
for comp in ("vae", "Qwen3-Embedding-0.6B", "acestep-5Hz-lm-1.7B"):
    p = os.path.join(CKPT, comp)
    assert contains_weights(p), "Komponen %s tidak berisi bobot setelah download selektif" % comp
    print("  OK", comp)
print("Disk bebas: %.1f GB" % free_gb(REPO))

print("\\n[2/4] Placeholder DiT turbo (tidak dipakai; hanya agar cek handler lolos) ...")
turbo_dir = os.path.join(CKPT, "acestep-v15-turbo")
os.makedirs(turbo_dir, exist_ok=True)
with open(os.path.join(turbo_dir, "model.safetensors"), "wb") as f:
    f.write(b"PLACEHOLDER - DiT turbo tidak dipakai notebook ini (generate memakai acestep-v15-base). File ini tidak pernah dibaca/di-load.")
with open(os.path.join(turbo_dir, "PLACEHOLDER-README.txt"), "w") as f:
    f.write("Placeholder: DiT turbo (acestep-v15-turbo) sengaja TIDAK diunduh untuk hemat disk.\\n"
            "Notebook ini generate dengan DiT base (acestep-v15-base).\\n"
            "File model.safetensors di folder ini BUKAN bobot asli dan tidak pernah di-load.\\n")
ok, msg = ensure_main_model()
print(msg)
assert ok, "ensure_main_model GAGAL: " + msg
print("Disk bebas: %.1f GB" % free_gb(REPO))

print("\\n[3/4] DiT base 2B (acestep-v15-base) ...")
assert free_gb(REPO) >= 5.5, "Disk bebas %.1f GB < 5,5 GB - DiT base (4,8 GB) tidak muat" % free_gb(REPO)
ok, msg = ensure_dit_model("acestep-v15-base")
print(msg)
assert ok, "ensure_dit_model GAGAL: " + msg
print("Disk bebas: %.1f GB" % free_gb(REPO))

print("\\n[4/4] Vocals LoRA DILEWATI (v6: tanpa LoRA) ...")
print("Disk bebas sesudah download: %.1f GB" % free_gb(REPO))
print("SEMUA BOBOT SIAP")
'''

GEN_SCRIPT = '''#!/usr/bin/env python3
# Generate nasheed: ACE-Step 1.5 base 2B TANPA LoRA + PATCH float32 + LM di CPU, offload mati, lagu Arab "دَرْبُ الْحَيَاةِ" 150 dtk (v15). Gagal keras kalau gagal.
import json, os, shutil, subprocess, sys, time, wave
# v4: MPLBACKEND warisan kernel Kaggle ('module://matplotlib_inline.backend_inline')
# ditolak matplotlib di venv (v3 crash di sini). Setel 'Agg' SEBELUM import torch/acestep.
os.environ["MPLBACKEND"] = "Agg"
# v5: pakai float32 (bukan float16 default) — T4 adalah GPU Turing (pre-Ampere),
# rawan overflow float16 yang menghasilkan latent NaN (v4 gagal di generate karenanya).
# ACE-Step membaca ACESTEP_DTYPE dari environment saat init handler.
os.environ["ACESTEP_DTYPE"] = "float32"
REPO = "/kaggle/working/ACE-Step-1.5"
os.chdir(REPO)
sys.path.insert(0, REPO)
batch = json.load(open(os.path.join(REPO, "batch_config.json"), encoding="utf-8"))
OUT_DIR = batch["output_dir"]
os.makedirs(OUT_DIR, exist_ok=True)

# v7: PAKSA float32 di T4 — patch source ACE-Step SEBELUM import acestep.
# Fakta dari source (bukan tebakan): handler memaksa float16 di GPU pre-Ampere
# (init_service_orchestrator.py: self.dtype = torch.float16), dan env var
# ACESTEP_DTYPE ternyata TIDAK PERNAH dibaca kode mana pun — hanya ada di teks
# hint error. Tanpa patch ini float32 tidak akan pernah aktif. Import di bawah
# mengambil source hasil clone (sys.path[0] = REPO), jadi patch file ini yang dipakai.
import glob as _glob
_patch_files = [os.path.join(REPO, "acestep/core/generation/handler/init_service_orchestrator.py")]
_patch_files += _glob.glob(os.path.join(REPO, ".venv/lib/python*/site-packages/acestep/core/generation/handler/init_service_orchestrator.py"))
_patched = 0
for _pf in _patch_files:
    if not os.path.isfile(_pf):
        continue
    with open(_pf, encoding="utf-8") as _f:
        _src = _f.read()
    if "self.dtype = torch.float16" in _src:
        _src = _src.replace("self.dtype = torch.float16", "self.dtype = torch.float32")
        with open(_pf, "w", encoding="utf-8") as _f:
            _f.write(_src)
        _patched += 1
        print("PATCH v7 diterapkan:", _pf)
assert _patched >= 1, "PATCH v7 GAGAL: pola 'self.dtype = torch.float16' tidak ketemu"
print("PATCH v7 OK: dtype pre-Ampere dipaksa float32 (%d file)" % _patched)

import torch
from acestep.handler import AceStepHandler
from acestep.llm_inference import LLMHandler
from acestep.inference import GenerationParams, GenerationConfig, generate_music

print("GPU:", torch.cuda.get_device_name(0),
      "| VRAM total %.1f GB" % (torch.cuda.get_device_properties(0).total_memory / 1e9))

print("\\n[1/4] Init DiT base 2B (v10: offload MATI, semua di GPU) ...")
dit = AceStepHandler()
ret = dit.initialize_service(project_root=REPO, config_path="acestep-v15-base",
                             device="cuda", use_flash_attention=False,
                             offload_to_cpu=False, offload_dit_to_cpu=False)
if isinstance(ret, tuple) and len(ret) == 2:
    _, ok = ret
    assert ok, "AceStepHandler.initialize_service gagal"
print("DiT base 2B siap")

print("\\n[2/4] Init LM (%s, backend %s, device CPU — bebaskan VRAM) ..." % (batch["lm_model_path"], batch["lm_backend"]))
llm = LLMHandler()
llm.initialize(checkpoint_dir=os.path.join(REPO, "checkpoints"),
               lm_model_path=batch["lm_model_path"], backend=batch["lm_backend"], device="cpu")
print("LM siap")

if batch["use_lora"]:
    print("\\n[3/4] Load Vocals LoRA ...")
    lora_dir = os.path.join(REPO, "vocals_lora")
    assert os.path.isdir(lora_dir), "Folder LoRA tidak ada: " + lora_dir
    dit.load_lora(lora_dir)
    dit.set_use_lora(True)
    dit.set_lora_scale(batch["lora_scale"])
    status = dit.get_lora_status()
    print("Status LoRA:", status)
    assert status.get("active"), "LoRA TIDAK aktif setelah load!"
    print("Vocals LoRA aktif (scale %.1f)" % batch["lora_scale"])
else:
    print("\\n[3/4] LoRA dilewati (use_lora=False)")

import gc
print("\\n[4/4] Generate BATCH: %d lagu (model sudah di-load sekali, tiap lagu ~15-25 mnt) ..." % len(batch["songs"]))
results = []
for _i, _slug in enumerate(batch["songs"], start=1):
    _cfg = json.load(open(os.path.join(REPO, "nasheed_config_%s.json" % _slug), encoding="utf-8"))
    print("\\n[%d/%d] Lagu: %s (%s, %d dtk, seed %d) ..." % (_i, len(batch["songs"]), _slug, _cfg["vocal_language"], _cfg["duration"], _cfg["seed"]))
    try:
        params = GenerationParams(
            task_type="text2music",
            caption=_cfg["caption"],
            lyrics=_cfg["lyrics"],
            vocal_language=_cfg["vocal_language"],
            duration=_cfg["duration"],
            inference_steps=_cfg["inference_steps"],
            guidance_scale=_cfg["guidance_scale"],
            seed=_cfg["seed"],
            thinking=_cfg["thinking"],
            lm_temperature=_cfg["lm_temperature"],
            use_cot_metas=_cfg["use_cot_metas"],
            use_cot_caption=_cfg["use_cot_caption"],
            use_cot_language=_cfg["use_cot_language"],
            dcw_enabled=_cfg["dcw_enabled"],
        )
        gconfig = GenerationConfig(batch_size=1, use_random_seed=False,
                                   seeds=[_cfg["seed"]], audio_format="wav")
        t0 = time.time()
        # v10: generate_music TIDAK raise kalau gagal — handler menangkap exception
        # internal lalu MENGEMBALIKAN GenerationResult(success=False, error="<pesan>").
        # Cek result.success dan CETAK result.error sebagai satu baris stdout.
        try:
            result = generate_music(dit, llm, params, gconfig, save_dir=OUT_DIR)
        except Exception as _e:
            import traceback as _tb
            print("GENERATE EXCEPTION %s: %s: %s" % (_slug, type(_e).__name__, str(_e)[:500]))
            print("TRACEBACK PENUH:")
            print(_tb.format_exc())
            raise
        print("Generate %s selesai dalam %.1f detik" % (_slug, time.time() - t0))
        if not result.success:
            print("GENERATE RESULT ERROR %s: " % _slug + str(getattr(result, "error", result))[:1000])
            raise RuntimeError("Generate GAGAL: " + str(getattr(result, "error", result)))
        _raw_wav = result.audios[0]["path"]
        if not os.path.isfile(_raw_wav):
            _raw_wav = os.path.join(OUT_DIR, os.path.basename(str(_raw_wav)))
        assert os.path.isfile(_raw_wav), "File audio tidak ditemukan: " + str(_raw_wav)
        # Generate memakai nama file UUID — ganti jadi 01-<slug>.wav supaya tiap lagu ketemu
        wav_path = os.path.join(OUT_DIR, "%02d-%s.wav" % (_i, _slug))
        os.rename(_raw_wav, wav_path)
        print("Audio WAV:", wav_path, "%.1f MB" % (os.path.getsize(wav_path) / 1e6))
        mp3_path = os.path.splitext(wav_path)[0] + ".mp3"
        r = subprocess.run(["ffmpeg", "-y", "-i", wav_path, "-codec:a", "libmp3lame",
                            "-q:a", "2", mp3_path], capture_output=True, text=True)
        assert r.returncode == 0, "ffmpeg gagal: " + r.stderr[-500:]
        print("Audio MP3:", mp3_path, "%.1f MB" % (os.path.getsize(mp3_path) / 1e6))
        with wave.open(wav_path, "rb") as w:
            dur = w.getnframes() / w.getframerate()
        print("Durasi audio %s: %.1f detik" % (_slug, dur))
        summary = {"slug": _slug, "title": _cfg.get("title", _slug), "wav": wav_path, "mp3": mp3_path,
                   "duration_sec": round(dur, 1),
                   "wav_mb": round(os.path.getsize(wav_path) / 1e6, 2),
                   "mp3_mb": round(os.path.getsize(mp3_path) / 1e6, 2),
                   "seed": _cfg["seed"], "vocal_language": _cfg["vocal_language"]}
        json.dump(summary, open(os.path.join(OUT_DIR, "generate_summary_%s.json" % _slug), "w",
                                encoding="utf-8"), ensure_ascii=False, indent=2)
        print("SELESAI - lagu %d/%d: %s" % (_i, len(batch["songs"]), _slug))
        results.append((_slug, True, ""))
    except Exception as _e:
        # Satu lagu gagal TIDAK menggagalkan batch — lanjut ke lagu berikutnya
        print("LAGU GAGAL: %s: %s: %s" % (_slug, type(_e).__name__, str(_e)[:500]))
        results.append((_slug, False, str(_e)[:300]))
    gc.collect()
    torch.cuda.empty_cache()
_ok = sum(1 for _, _s, _ in results if _s)
print("\\nSELESAI - BATCH %d LAGU: %d berhasil, %d gagal" % (len(results), _ok, len(results) - _ok))
for _slug, _s, _err in results:
    print("  %s: %s%s" % (_slug, "OK" if _s else "GAGAL", (" - " + _err) if _err else ""))
assert _ok > 0, "BATCH GAGAL TOTAL: semua lagu gagal"
print("SELESAI - nasheed batch berhasil dibuat")
'''

_song_lines = ""
for _s in SONGS:
    _song_lines += "- **%s** — %s, %d dtk, seed %d" % (_s["slug"], _s.get("title") or _s["slug"], int(_s["duration"]), int(_s["seed"])) + chr(10)
_song_lines = _song_lines.rstrip(chr(10))
CELL1_MD = '''# Nasheed Studio AI — BATCH v16: N lagu sekaligus, satu sesi Kaggle

**Resep v14/v15 yang terbukti: vokal saja tanpa instrumen, guidance 9.0, Demucs ON, LoRA off.**

**Daftar lagu batch ini:**
''' + _song_lines + '''

**Yang dijalankan notebook ini (Run All):**
1. Cek lingkungan (GPU, Python, disk, ffmpeg)
2. Install ACE-Step 1.5 (git clone + `uv sync` — cara resmi; `pip install acestep` TIDAK ADA)
3. Download bobot: model utama SELEKTIF (VAE + text encoder + LM 1.7B; DiT turbo ~4,7 GB tidak diunduh karena tidak dipakai) + DiT base 2B (Vocals LoRA DILEWATI di v6)
4. Konfigurasi batch (satu config per lagu + `batch_config.json`)
5. Generate SEMUA lagu berurutan — model di-load SEKALI di awal, tiap lagu ~15-25 mnt; satu lagu gagal tidak menghentikan lagu lain
6. Demucs per lagu — pisahkan vokal tiap hasil, simpan `<nomor>-<slug>-vocals.mp3` di `/kaggle/working/nasheed-output`

**Syarat Kaggle:** Accelerator = **GPU (T4)**, Internet = **ON** (panel kanan).
Perkiraan waktu batch 3 lagu @150 dtk: install + download ~20 mnt, generate ~60 mnt, Demucs ~10 mnt — total ~1,5-2 jam.
'''


CELL2_CODE = '''import os, shutil, subprocess, sys

# v4: kernel notebook Kaggle menyetel MPLBACKEND=module://matplotlib_inline.backend_inline;
# nilai itu DITOLAK matplotlib di dalam venv (v3 gagal di generate karenanya).
# 'Agg' = backend headless yang didukung. Disetel di sini supaya diwariskan ke
# SEMUA subprocess venv (download bobot + generate).
os.environ["MPLBACKEND"] = "Agg"
# v5: ACESTEP_DTYPE=float32 (default float16) — mencegah overflow float16 di T4
# yang membuat latent NaN di v4. Diwariskan ke semua subprocess venv.
os.environ["ACESTEP_DTYPE"] = "float32"

WORK = "/kaggle/working"
REPO = os.path.join(WORK, "ACE-Step-1.5")
VENV_PY = os.path.join(REPO, ".venv", "bin", "python")
OUT_DIR = os.path.join(WORK, "nasheed-output")

def run(cmd, cwd=None):
    """Jalankan perintah shell; gagal keras kalau exit != 0."""
    print("+", cmd if isinstance(cmd, str) else " ".join(cmd))
    r = subprocess.run(cmd, cwd=cwd, shell=isinstance(cmd, str))
    if r.returncode != 0:
        raise RuntimeError(f"Perintah gagal (exit {r.returncode}): {cmd}")
    return r

print("Python:", sys.version.split()[0])
print("Catatan: Python kernel Kaggle boleh 3.13 - venv ACE-Step akan memakai Python 3.12 (diunduh uv).")
import torch
print("torch:", torch.__version__)
assert torch.cuda.is_available(), "GPU TIDAK AKTIF - set Accelerator = GPU (T4) di panel kanan Kaggle, lalu Run All lagi"
print("GPU:", torch.cuda.get_device_name(0))
print("VRAM total: %.1f GB" % (torch.cuda.get_device_properties(0).total_memory / 1e9))
du = shutil.disk_usage(WORK)
print("Disk /kaggle/working: total %.1f GB, bebas %.1f GB" % (du.total / 1e9, du.free / 1e9))
assert shutil.which("ffmpeg"), "ffmpeg tidak ditemukan di image Kaggle"
print("ffmpeg:", shutil.which("ffmpeg"))
print("OK - lingkungan siap")
'''

CELL3_CODE = '''# 1) uv (package manager; cara resmi install ACE-Step 1.5)
uv = shutil.which("uv") or os.path.expanduser("~/.local/bin/uv")
if not os.path.exists(uv):
    run("curl -LsSf https://astral.sh/uv/install.sh | sh")
    uv = os.path.expanduser("~/.local/bin/uv")
assert os.path.exists(uv), "uv gagal terpasang"
print("uv:", uv)

# 2) Python 3.12 untuk venv (ACE-Step butuh 3.11-3.12; kernel Kaggle saat ini 3.13)
run([uv, "python", "install", "3.12"])

# 3) Clone repo ACE-Step 1.5 (https://github.com/ACE-Step/ACE-Step-1.5)
if not os.path.isdir(REPO):
    run(["git", "clone", "--depth", "1", "https://github.com/ACE-Step/ACE-Step-1.5.git", REPO])
else:
    print("Repo sudah ada, lewati clone:", REPO)

# 4) Install dependensi (langkah paling lama: torch CUDA + semua dep)
print("Menjalankan 'uv sync --python 3.12' ...")
run([uv, "sync", "--python", "3.12"], cwd=REPO)
assert os.path.isfile(VENV_PY), "venv python tidak ditemukan setelah uv sync: " + VENV_PY
run([VENV_PY, "-c", "import sys; assert (3, 11) <= sys.version_info < (3, 13); print('venv python:', sys.version.split()[0])"])
run([VENV_PY, "-c", "import acestep, torch; print('acestep OK, torch', torch.__version__)"])
print("OK - instalasi selesai")
'''

CELL4_CODE = '''DL_SCRIPT = r"""
''' + DL_SCRIPT + '''"""
dl_path = os.path.join(REPO, "download_weights.py")
with open(dl_path, "w", encoding="utf-8") as f:
    f.write(DL_SCRIPT)
print("download_weights.py ditulis")
run([VENV_PY, dl_path], cwd=REPO)
'''

_EMBEDDED_SONGS = json.dumps(SONGS, ensure_ascii=False).replace("\\", "\\\\")
CELL5_CODE = '''import json
os.makedirs(OUT_DIR, exist_ok=True)

# Batch v16: daftar lagu (ditulis builder dari songs.json).
# Satu config JSON per lagu + batch_config.json untuk cell generate.
_songs = json.loads("""''' + _EMBEDDED_SONGS + '''""")
CAPTION_TEMPLATE = (
    "Male vocals only, no instruments, no drums, no percussion, no piano, "
    "no guitar, no strings, no flute, no synths, no beatbox, no backing vocals, "
    "no female vocals. Solo male nasheed, a cappella, clear {LANG} pronunciation, "
    "soft, emotional and devotional, slow tempo, preserve the given lyrics exactly."
)
_slugs = []
for _s in _songs:
    _lang = _s["vocal_language"]
    _lang_word = "Arabic" if _lang == "ar" else ("English" if _lang == "en" else "clear")
    _caption = _s.get("caption") or CAPTION_TEMPLATE.format(LANG=_lang_word)
    assert len(_caption) <= 512, "Caption %s %d karakter, melebihi batas 512" % (_s["slug"], len(_caption))
    assert len(_s["lyrics"]) <= 4096, "Lirik %s melebihi 4096 karakter" % _s["slug"]
    _config = {
        "slug": _s["slug"], "title": _s.get("title", _s["slug"]),
        "lyrics": _s["lyrics"], "caption": _caption,
        "vocal_language": _lang, "duration": int(_s["duration"]), "seed": int(_s["seed"]),
        "inference_steps": 50, "guidance_scale": 9.0, "lm_temperature": 0.85,
        "thinking": True, "use_cot_metas": True, "use_cot_caption": False,
        "use_cot_language": False, "dcw_enabled": False,
        "use_lora": False, "lora_scale": 1.0,
        "lm_model_path": "acestep-5Hz-lm-1.7B", "lm_backend": "pt",
        "output_dir": OUT_DIR,
    }
    with open(os.path.join(REPO, "nasheed_config_%s.json" % _s["slug"]), "w", encoding="utf-8") as _f:
        json.dump(_config, _f, ensure_ascii=False, indent=2)
    _slugs.append(_s["slug"])
    print("Lagu %d/%d: %s (%s, %d dtk, seed %d)" % (len(_slugs), len(_songs), _s["slug"], _lang, int(_s["duration"]), int(_s["seed"])))
_batch = {"output_dir": OUT_DIR, "songs": _slugs,
          "lm_model_path": "acestep-5Hz-lm-1.7B", "lm_backend": "pt",
          "use_lora": False, "lora_scale": 1.0}
with open(os.path.join(REPO, "batch_config.json"), "w", encoding="utf-8") as _f:
    json.dump(_batch, _f, ensure_ascii=False, indent=2)
print("Konfigurasi batch disimpan: %d lagu" % len(_slugs))
'''


CELL6_CODE = '''GEN_SCRIPT = r"""
''' + GEN_SCRIPT + '''"""
gen_path = os.path.join(REPO, "nasheed_generate.py")
with open(gen_path, "w", encoding="utf-8") as f:
    f.write(GEN_SCRIPT)
print("nasheed_generate.py ditulis")
run([VENV_PY, gen_path], cwd=REPO)
'''

CELL7_CODE = '''RUN_DEMUCS = True  # v16: pisahkan vokal untuk SETIAP lagu hasil batch (install via uv pip karena venv tanpa pip)
if not RUN_DEMUCS:
    print("Demucs dilewati (RUN_DEMUCS=False).")
else:
    import glob
    _done = 0
    _total = 0
    try:
        run([uv, "pip", "install", "--python", VENV_PY, "demucs"])
        _install_ok = True
    except Exception as _e:
        print("DEMUCS GAGAL (best-effort, install gagal): %s: %s" % (type(_e).__name__, str(_e)[:300]))
        _install_ok = False
    if _install_ok:
        for _src in sorted(glob.glob(os.path.join(OUT_DIR, "*.wav"))):
            _base = os.path.splitext(os.path.basename(_src))[0]
            if _base.endswith("-vocals"):
                continue
            _total += 1
            try:
                print("Memisahkan vokal dari:", _src)
                _sep_dir = os.path.join(OUT_DIR, "separated")
                run([VENV_PY, "-m", "demucs", "--two-stems=vocals", "-o", _sep_dir, _src])
                _vocals = os.path.join(_sep_dir, "htdemucs", _base, "vocals.wav")
                assert os.path.isfile(_vocals), "File vokal tidak ditemukan: " + _vocals
                _vocals_wav = os.path.join(OUT_DIR, _base + "-vocals.wav")
                shutil.copyfile(_vocals, _vocals_wav)
                print("Vokal saja (WAV):", _vocals_wav, "%.1f MB" % (os.path.getsize(_vocals_wav) / 1e6))
                _vocals_mp3 = os.path.join(OUT_DIR, _base + "-vocals.mp3")
                _r = subprocess.run(["ffmpeg", "-y", "-i", _vocals, "-codec:a", "libmp3lame",
                                    "-q:a", "2", _vocals_mp3], capture_output=True, text=True)
                assert _r.returncode == 0, "ffmpeg vokal gagal: " + _r.stderr[-300:]
                print("Vokal saja (MP3):", _vocals_mp3, "%.1f MB" % (os.path.getsize(_vocals_mp3) / 1e6))
                print("DEMUCS SELESAI - " + _base)
                _done += 1
            except Exception as _e:
                print("DEMUCS GAGAL (best-effort, %s): %s: %s" % (_base, type(_e).__name__, str(_e)[:300]))
        print("DEMUCS BATCH SELESAI - %d/%d vokal siap" % (_done, _total))
'''


CELL8_MD = '''## Selesai — langkah berikut

**Hasil:** `/kaggle/working/nasheed-output/` berisi per lagu: `01-<slug>.wav` + `.mp3` + `generate_summary_<slug>.json`, plus `<nomor>-<slug>-vocals.mp3` (Demucs). Download dari panel kanan Kaggle (Output).

**Mengganti lagu:** ubah `songs.json` (lirik / bahasa / durasi / seed), jalankan ulang `build_notebook_v16.py`, lalu push ulang notebook. Bahasa: `"ar"` Arab, `"en"` Inggris, `"unknown"` = deteksi otomatis.

**Kalau ada lagu yang gagal di batch:** cek log baris `LAGU GAGAL: <slug>` — lagu lain tetap jalan. Lagu gagal bisa dibuat ulang sendiri (pakai builder v15 satu lagu) dengan seed berbeda.

**Kalau hasil kurang bagus:**
- Masih ada instrumen — stem vokal Demucs (`-vocals.mp3`) adalah hasil utama; jangan naikkan `lora_scale` di atas 1.0.
- Pengucapan kurang jelas — coba `vocal_language="unknown"`, atau tes dulu dengan lirik Inggris.
- OOM (VRAM habis) — turunkan durasi lagu itu ke 120 dtk (kebutuhan VRAM naik linear dengan durasi).

**Catatan disk (terukur di Kaggle, sesi 21 GB):** venv + repo ~8,1 GB, model utama selektif ~5,4 GB, DiT base 4,8 GB — total ~18,6 GB. Folder `checkpoints/acestep-v15-turbo` berisi placeholder `model.safetensors` (BUKAN bobot asli): DiT turbo sengaja tidak diunduh, dan file itu tidak pernah di-load — ia hanya ada supaya cek keberadaan model utama di handler ACE-Step lolos. Generate memakai DiT base.

**Kuota GPU:** sesi ini berbagi kuota 30 jam/minggu dengan kernel AutoCut Cuculemon yang sedang jalan di akun yang sama.
'''


cells = [
    nbf.v4.new_markdown_cell(CELL1_MD),
    nbf.v4.new_code_cell(CELL2_CODE),
    nbf.v4.new_code_cell(CELL3_CODE),
    nbf.v4.new_code_cell(CELL4_CODE),
    nbf.v4.new_code_cell(CELL5_CODE),
    nbf.v4.new_code_cell(CELL6_CODE),
    nbf.v4.new_code_cell(CELL7_CODE),
    nbf.v4.new_markdown_cell(CELL8_MD),
]

nb = nbf.v4.new_notebook()
nb.cells = cells
nb.metadata = {
    "kernelspec": {"display_name": "Python 3", "language": "python", "name": "python3"},
    "language_info": {"name": "python", "version": "3.12.0"},
}
_code_cells = [c.source for c in nb.cells if c.cell_type == "code"]
assert not any("LYRICS_AR" in s for s in _code_cells), "LYRICS_AR bocor ke cell kode (bug ala v11)"
assert any("SELESAI - BATCH" in s for s in _code_cells), "Marker batch tidak ada di cell generate"
assert any("for _i, _slug in enumerate(batch" in s for s in _code_cells), "Loop batch tidak ada di cell generate"
assert any("DEMUCS BATCH SELESAI" in s for s in _code_cells), "Loop Demucs batch tidak ada"
nbf.validate(nb)
nbf.write(nb, OUT)
print("written:", OUT)
print("cells:", len(nb.cells))
