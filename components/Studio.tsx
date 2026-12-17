"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { generateScript } from "@/lib/dialogue/engine";
import { dialogueEngineLabel } from "@/lib/dialogue/labels";
import { disposeObject, enableShadows, parseGltf, stripUtilityNodes } from "@/lib/scene/gltf";
import { createWorld, type World } from "@/lib/scene/world";
import { DEFAULT_CROP, lineDuration, sipLabel, VENUE_LABEL, type ActionId, type ScriptLine, type ScriptRequest, type VenueId, type VibeId } from "@/lib/types";
import { appearanceOf, makeSample, type HeadKind, type PersonState } from "./model";
import { Panel } from "./Panel";
import { Settings } from "./Settings";
import { downloadSnapshot } from "./snapshot";

type Phase = "ready" | "playing" | "paused" | "between";
type EngineInfo = {
  viewer: string;
  head: { label: string; active: string; configured: boolean; progress?: string | null; provider?: string | null };
  dialogue: { label: string; active: string; configured: boolean };
};

const FALLBACK_ENGINE: EngineInfo = {
  viewer: "local",
  head: { label: "内置写实头模", active: "builtin", configured: false, progress: null, provider: null },
  dialogue: { label: "内置对白", active: "builtin", configured: false },
};

function isCommercialHead(active: string | undefined): boolean {
  return active === "tripo" || active === "meshy" || active === "custom" || active === "external";
}

async function readPortrait(file: File): Promise<{ image: HTMLImageElement; url: string }> {
  if (file.size > 12 * 1024 * 1024) throw new Error("照片请小于 12 MB");
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) throw new Error("请上传 JPG、PNG 或 WebP 肖像");
  const url = URL.createObjectURL(file);
  const image = new Image();
  image.decoding = "async";
  await new Promise<void>((resolve, reject) => {
    image.onload = () => resolve();
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("这张照片读不出来"));
    };
    image.src = url;
  });
  return { image, url };
}

async function readGlb(file: File): Promise<ArrayBuffer> {
  const name = file.name.toLowerCase();
  if (!name.endsWith(".glb") && file.type !== "model/gltf-binary") throw new Error("请上传 .glb 文件");
  if (file.size > 30 * 1024 * 1024) throw new Error("模型请小于 30 MB");
  return file.arrayBuffer();
}

function portraitPayload(image: CanvasImageSource) {
  const canvas = document.createElement("canvas");
  canvas.width = 768;
  canvas.height = 960;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const width = "naturalWidth" in image && image.naturalWidth ? image.naturalWidth : Number("width" in image ? image.width : 768);
  const height = "naturalHeight" in image && image.naturalHeight ? image.naturalHeight : Number("height" in image ? image.height : 960);
  const scale = Math.max(canvas.width / Math.max(width, 1), canvas.height / Math.max(height, 1));
  const w = width * scale;
  const h = height * scale;
  ctx.drawImage(image, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
  const imageBase64 = (canvas.toDataURL("image/jpeg", 0.86).split(",")[1] ?? "");
  return { imageBase64, mimeType: "image/jpeg" as const };
}

async function mountGlb(buffer: ArrayBuffer) {
  const object = await parseGltf(buffer);
  stripUtilityNodes(object);
  enableShadows(object);
  return object;
}

export default function Studio() {
  const hostRef = useRef<HTMLDivElement>(null);
  const worldRef = useRef<World | null>(null);
  const [personA, setPersonA] = useState<PersonState>(() => makeSample("A"));
  const [personB, setPersonB] = useState<PersonState>(() => makeSample("B"));
  const peopleRef = useRef({ A: personA, B: personB });
  peopleRef.current = { A: personA, B: personB };
  const [venue, setVenue] = useState<VenueId>("cafe");
  const [customName, setCustomName] = useState<string | null>(null);
  const [vibe, setVibe] = useState<VibeId>("first");
  const [phase, setPhase] = useState<Phase>("ready");
  const phaseRef = useRef<Phase>("ready");
  phaseRef.current = phase;
  const [note, setNote] = useState("");
  const [log, setLog] = useState<{ speaker: "A" | "B"; text: string }[]>([]);
  const [manualSlot, setManualSlot] = useState<"A" | "B">("A");
  const manualRef = useRef<"A" | "B">("A");
  manualRef.current = manualSlot;
  const [draft, setDraft] = useState("");
  const draftRef = useRef("");
  draftRef.current = draft;
  const [toast, setToast] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [panelOpen, setPanelOpen] = useState(true);
  const [tts, setTts] = useState(false);
  const ttsRef = useRef(false);
  ttsRef.current = tts;
  const [preset, setPreset] = useState<"wide" | "A" | "B" | "orbit" | null>("wide");
  const [engine, setEngine] = useState<EngineInfo>(FALLBACK_ENGINE);
  const engineRef = useRef(engine);
  engineRef.current = engine;
  const [busy, setBusy] = useState<"A" | "B" | null>(null);
  const [webglError, setWebglError] = useState("");
  const bubbleRef = useRef({ A: "", B: "" });
  const bubbleEls = useRef<{ A: HTMLDivElement | null; B: HTMLDivElement | null }>({ A: null, B: null });
  const [bubbleText, setBubbleText] = useState({ A: "", B: "" });
  const urls = useRef<{ A: string | null; B: string | null }>({ A: null, B: null });
  const photoGen = useRef({ A: 0, B: 0 });
  const genRef = useRef(0);
  const pausedRef = useRef(false);
  const chainRef = useRef(Promise.resolve());
  const chapterRef = useRef(0);
  const historyRef = useRef<{ speaker: "A" | "B"; text: string }[]>([]);
  const pendingRef = useRef<ScriptLine[]>([]);
  const loopAlive = useRef(false);
  const seedRef = useRef((Math.random() * 1e9) >>> 0);
  const venueRef = useRef<VenueId>("cafe");
  venueRef.current = venue;
  const vibeRef = useRef<VibeId>("first");
  vibeRef.current = vibe;
  const alive = useRef(true);

  function showToast(text: string) {
    setToast(text);
    window.setTimeout(() => setToast((current) => (current === text ? null : current)), 3400);
  }

  function showLine(speaker: "A" | "B", text: string) {
    bubbleRef.current = { A: speaker === "A" ? text : "", B: speaker === "B" ? text : "" };
    setBubbleText(bubbleRef.current);
    setLog((prev) => [...prev, { speaker, text }].slice(-6));
  }

  function sleep(ms: number, gen: number) {
    return new Promise<void>((resolve) => {
      const started = performance.now();
      const tick = () => {
        if (!alive.current || gen !== genRef.current || performance.now() - started >= ms) resolve();
        else requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
  }

  async function present(line: ScriptLine, gen: number) {
    if (gen !== genRef.current) return false;
    showLine(line.speaker, line.text);
    worldRef.current?.setSpeaking(line.speaker);
    if (line.action) worldRef.current?.playAction(line.speaker, line.action);
    if (ttsRef.current && "speechSynthesis" in window) {
      try {
        const utter = new SpeechSynthesisUtterance(line.text);
        utter.lang = "zh-CN";
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(utter);
      } catch {
        // The caption still shows when this browser has no Chinese voice.
      }
    }
    await sleep(lineDuration(line.text), gen);
    if (gen !== genRef.current) return false;
    historyRef.current = [...historyRef.current, { speaker: line.speaker, text: line.text }].slice(-8);
    return true;
  }

  function enqueue(task: (gen: number) => Promise<void>) {
    const gen = ++genRef.current;
    window.speechSynthesis?.cancel();
    chainRef.current = chainRef.current.then(() => task(gen)).catch(() => undefined);
  }

  function currentRequest(chapter: number): ScriptRequest {
    const people = peopleRef.current;
    return {
      nameA: people.A.name.trim().slice(0, 16) || "林晓舟",
      nameB: people.B.name.trim().slice(0, 16) || "周予白",
      tagsA: people.A.tags.slice(0, 3),
      tagsB: people.B.tags.slice(0, 3),
      venue: venueRef.current,
      vibe: vibeRef.current,
      seed: seedRef.current,
      chapter,
      history: historyRef.current.slice(-8),
    };
  }

  async function fetchLines(chapter: number): Promise<ScriptLine[]> {
    const request = currentRequest(chapter);
    try {
      const res = await fetch("/api/dialogue", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(request),
      });
      if (!res.ok) throw new Error("status");
      const data = (await res.json()) as { engine?: string; lines?: ScriptLine[] };
      if (!Array.isArray(data.lines) || data.lines.length < 4) throw new Error("shape");
      if (alive.current) {
        const active = data.engine === "xai" || data.engine === "openai" || data.engine === "llm" ? data.engine : "builtin";
        setEngine((prev) => ({
          ...prev,
          dialogue: {
            ...prev.dialogue,
            label: dialogueEngineLabel(active),
            active,
          },
        }));
      }
      return data.lines;
    } catch {
      if (alive.current) {
        setEngine((prev) => ({
          ...prev,
          dialogue: { ...prev.dialogue, label: dialogueEngineLabel("builtin"), active: "builtin" },
        }));
      }
      return generateScript(request);
    }
  }

  async function playList(lines: ScriptLine[], gen: number) {
    loopAlive.current = true;
    pendingRef.current = [...lines];
    try {
      for (const line of lines) {
        if (gen !== genRef.current) return;
        while (pausedRef.current && gen === genRef.current) await sleep(140, gen);
        if (gen !== genRef.current) return;
        pendingRef.current = pendingRef.current.slice(1);
        const finished = await present(line, gen);
        if (!finished) return;
      }
      if (gen !== genRef.current) return;
      pendingRef.current = [];
      worldRef.current?.setSpeaking(null);
      setPhase("between");
      if (chapterRef.current >= 2) setNote("这一段约会先到这里。想继续的话，再来一段。");
    } finally {
      loopAlive.current = false;
    }
  }

  function startDate() {
    pausedRef.current = false;
    chapterRef.current = 0;
    historyRef.current = [];
    pendingRef.current = [];
    setLog([]);
    setNote("");
    bubbleRef.current = { A: "", B: "" };
    setBubbleText({ A: "", B: "" });
    setPhase("playing");
    enqueue(async (gen) => {
      const lines = await fetchLines(0);
      if (gen !== genRef.current) return;
      await playList(lines, gen);
    });
  }

  function nextChapter() {
    pausedRef.current = false;
    chapterRef.current = Math.min(8, chapterRef.current + 1);
    setNote("");
    setPhase("playing");
    enqueue(async (gen) => {
      const lines = await fetchLines(chapterRef.current);
      if (gen !== genRef.current) return;
      await playList(lines, gen);
    });
  }

  function resume() {
    const restart = !loopAlive.current && pendingRef.current.length > 0;
    pausedRef.current = false;
    setPhase("playing");
    if (!restart) return;
    const lines = [...pendingRef.current];
    enqueue(async (gen) => {
      await playList(lines, gen);
    });
  }

  function sayManual() {
    const text = draftRef.current.replace(/\s+/g, " ").trim().slice(0, 80);
    if (!text) {
      showToast("先写一句想说的话");
      return;
    }
    const speaker = manualRef.current;
    if (phaseRef.current === "playing") {
      pausedRef.current = true;
      setPhase("paused");
    }
    setDraft("");
    enqueue(async (gen) => {
      const finished = await present({ speaker, text }, gen);
      if (!finished || gen !== genRef.current) return;
      worldRef.current?.setSpeaking(null);
    });
  }

  async function maybeExternal(slot: "A" | "B", image: CanvasImageSource, gen: number) {
    const head = engineRef.current.head;
    if (!head.configured && !isCommercialHead(head.active)) return;
    const payload = portraitPayload(image);
    if (!payload?.imageBase64) return;
    setBusy(slot);
    const progress = head.progress || "正在生成写实 3D 人头…";
    showToast(progress);
    try {
      const res = await fetch("/api/reconstruct-head", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as {
        engine?: string;
        provider?: string;
        label?: string;
        glbBase64?: string;
        error?: { stage?: string; code?: string | number | null; message?: string; httpStatus?: number | null };
      };
      if (!alive.current || photoGen.current[slot] !== gen) return;
      const engine = data.engine || data.provider;
      if (isCommercialHead(engine) && data.glbBase64) {
        const binary = Uint8Array.from(atob(data.glbBase64), (char) => char.charCodeAt(0));
        const object = await mountGlb(binary.buffer);
        if (photoGen.current[slot] !== gen) {
          disposeObject(object);
          return;
        }
        worldRef.current?.setCustomHead(slot, object);
        const apply = slot === "A" ? setPersonA : setPersonB;
        apply((prev) => ({ ...prev, headKind: "external" as const }));
        showToast(data.label ? `${data.label}已经接上` : "写实 3D 头模已经接上");
        if (engine && engine !== "builtin") {
          setEngine((prev) => ({
            ...prev,
            head: {
              ...prev.head,
              active: engine,
              label: data.label || prev.head.label,
              configured: true,
            },
          }));
        }
      } else if (alive.current && photoGen.current[slot] === gen) {
        const detail = data.error
          ? `（${data.error.stage || "error"}${data.error.code != null ? ` ${data.error.code}` : ""}${data.error.httpStatus ? ` HTTP ${data.error.httpStatus}` : ""}）`
          : "";
        showToast(`商业重建没有接上${detail}，继续使用内置写实头模`);
      }
    } catch {
      if (alive.current && photoGen.current[slot] === gen) showToast("商业重建没有接上，继续使用内置写实头模");
    } finally {
      if (photoGen.current[slot] === gen) setBusy((current) => (current === slot ? null : current));
    }
  }

  useEffect(() => {
    alive.current = true;
    fetch("/api/engine-status")
      .then((res) => res.json())
      .then((data: EngineInfo) => {
        if (alive.current && data?.head && data?.dialogue) setEngine(data);
      })
      .catch(() => undefined);
    return () => {
      alive.current = false;
      window.speechSynthesis?.cancel();
      if (urls.current.A?.startsWith("blob:")) URL.revokeObjectURL(urls.current.A);
      if (urls.current.B?.startsWith("blob:")) URL.revokeObjectURL(urls.current.B);
    };
  }, []);

  useLayoutEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const canvas = document.createElement("canvas");
    canvas.className = "viewport-canvas";
    host.appendChild(canvas);
    let world: World;
    try {
      world = createWorld(canvas);
    } catch {
      setWebglError("这台设备暂时开不了三维画面。");
      canvas.remove();
      return;
    }
    worldRef.current = world;
    world.onFrame = () => {
      const points = world.bubbles();
      (["A", "B"] as const).forEach((slot) => {
        const el = bubbleEls.current[slot];
        const point = points[slot];
        if (!el) return;
        el.style.transform = `translate(${point.x}px, ${point.y}px) translate(-50%, -120%)`;
        el.hidden = !bubbleRef.current[slot] || !point.visible;
      });
    };
    world.onUserCamera = () => setPreset(null);
    const people = peopleRef.current;
    world.setPerson("A", appearanceOf(people.A), people.A.image, people.A.crop);
    world.setPerson("B", appearanceOf(people.B), people.B.image, people.B.crop);
    world.renderFrame();
    return () => {
      world.onFrame = null;
      world.dispose();
      if (worldRef.current === world) worldRef.current = null;
      canvas.remove();
    };
  }, []);

  const visualA = `${personA.gender}|${personA.body}|${personA.outfit}|${personA.hair}|${personA.crop.zoom}|${personA.crop.x}|${personA.crop.y}|${personA.previewUrl}`;
  const visualB = `${personB.gender}|${personB.body}|${personB.outfit}|${personB.hair}|${personB.crop.zoom}|${personB.crop.x}|${personB.crop.y}|${personB.previewUrl}`;
  const skipSync = useRef(true);
  useEffect(() => {
    if (skipSync.current) {
      skipSync.current = false;
      return;
    }
    const id = window.setTimeout(() => {
      const world = worldRef.current;
      if (!world) return;
      const people = peopleRef.current;
      world.setPerson("A", appearanceOf(people.A), people.A.image, people.A.crop);
      world.setPerson("B", appearanceOf(people.B), people.B.image, people.B.crop);
    }, 70);
    return () => window.clearTimeout(id);
  }, [visualA, visualB]);

  function loadSamples() {
    if (urls.current.A?.startsWith("blob:")) URL.revokeObjectURL(urls.current.A);
    if (urls.current.B?.startsWith("blob:")) URL.revokeObjectURL(urls.current.B);
    urls.current = { A: null, B: null };
    photoGen.current.A += 1;
    photoGen.current.B += 1;
    const nextA = makeSample("A");
    const nextB = makeSample("B");
    setPersonA(nextA);
    setPersonB(nextB);
    const world = worldRef.current;
    world?.clearCustom("A");
    world?.clearCustom("B");
    world?.setPerson("A", appearanceOf(nextA), nextA.image, nextA.crop);
    world?.setPerson("B", appearanceOf(nextB), nextB.image, nextB.crop);
    showToast("示例人物林晓舟和周予白已经入座");
  }

  async function onPhoto(slot: "A" | "B", file: File) {
    const gen = ++photoGen.current[slot];
    try {
      const { image, url } = await readPortrait(file);
      if (photoGen.current[slot] !== gen) {
        URL.revokeObjectURL(url);
        return;
      }
      const previous = urls.current[slot];
      if (previous?.startsWith("blob:")) URL.revokeObjectURL(previous);
      urls.current[slot] = url;
      const current = peopleRef.current[slot];
      const keepBlender = current.headKind === "blender-head" || current.headKind === "blender-body";
      const next: PersonState = {
        ...current,
        image,
        previewUrl: url,
        crop: { ...DEFAULT_CROP },
        headKind: keepBlender ? current.headKind : "sculpt",
      };
      if (slot === "A") setPersonA(next);
      else setPersonB(next);
      if (keepBlender) {
        showToast("照片已更新。Blender 模型还在，点「恢复生成形象」可切回照片头模。");
        return;
      }
      worldRef.current?.clearCustom(slot);
      worldRef.current?.setPerson(slot, appearanceOf(next), next.image, next.crop);
      void maybeExternal(slot, image, gen);
    } catch (error) {
      showToast(error instanceof Error ? error.message : "照片没有读出来");
    }
  }

  async function onGlb(slot: "A" | "B", file: File, kind: HeadKind) {
    const gen = ++photoGen.current[slot];
    try {
      const object = await mountGlb(await readGlb(file));
      if (photoGen.current[slot] !== gen) {
        disposeObject(object);
        return;
      }
      if (kind === "blender-body") worldRef.current?.setCustomBody(slot, object);
      else worldRef.current?.setCustomHead(slot, object);
      const apply = slot === "A" ? setPersonA : setPersonB;
      apply((prev) => ({ ...prev, headKind: kind }));
      showToast(kind === "blender-body" ? "全身模型已装上。骨骼里若有 Head 和 Arm，动作会跟着动。" : "头部模型已替换雕塑头模。");
    } catch (error) {
      showToast(error instanceof Error ? error.message : "这个模型暂时读不了，请换一个 glTF 2.0 的 .glb");
    }
  }

  function restore(slot: "A" | "B") {
    photoGen.current[slot] += 1;
    worldRef.current?.clearCustom(slot);
    const apply = slot === "A" ? setPersonA : setPersonB;
    apply((prev) => ({ ...prev, headKind: "sculpt" }));
  }

  async function onVenueFile(file: File) {
    try {
      const missing = await worldRef.current?.loadVenueGlb(await readGlb(file));
      setCustomName(file.name);
      const absent = (missing ?? []).filter((name) => name.startsWith("seat") || name.startsWith("camera"));
      showToast(absent.length ? `场景已载入。缺少 ${absent.join("、")}，已用默认座位和机位补上。` : "场景已接上，座位和机位会按锚点名称对齐。");
    } catch (error) {
      showToast(error instanceof Error ? error.message : "这个场景暂时读不了");
    }
  }

  function chooseCamera(next: "wide" | "A" | "B" | "orbit") {
    setPreset(next);
    worldRef.current?.setCamera(next);
  }

  function snapshot() {
    const world = worldRef.current;
    if (!world) return;
    world.renderFrame();
    const place = customName ? customName.replace(/\.glb$/i, "") : VENUE_LABEL[venue];
    downloadSnapshot(world.canvas, world.bubbles(), bubbleRef.current, { A: personA.name || "人物A", B: personB.name || "人物B" }, place);
  }

  const sceneName = customName ? customName.replace(/\.glb$/i, "") : VENUE_LABEL[venue];

  return (
    <div className={panelOpen ? "studio" : "studio collapsed"}>
      <div className="viewport" ref={hostRef}>
        <div className="hud">
          <div className="brand">
            <div className="mark">约</div>
            <div>
              <h1>绘约</h1>
              <p>{sceneName} · {personA.name || "人物A"} 与 {personB.name || "人物B"}</p>
            </div>
          </div>
          <div className="engine-pills">
            <button className="pill" type="button" onClick={() => setSettingsOpen(true)}>{engine.head.label}</button>
            <button className="pill" type="button" onClick={() => setSettingsOpen(true)}>{engine.dialogue.label}</button>
            <button className={tts ? "pill active" : "pill"} type="button" onClick={() => setTts((value) => !value)}>{tts ? "语音开" : "语音关"}</button>
          </div>
          <button className="collapse" type="button" onClick={() => setPanelOpen((value) => !value)}>{panelOpen ? "收起" : "控制台"}</button>
          <div ref={(node) => { bubbleEls.current.A = node; }} className="bubble" hidden={!bubbleText.A}>
            <strong>{personA.name}</strong>
            <p>{bubbleText.A}</p>
          </div>
          <div ref={(node) => { bubbleEls.current.B = node; }} className="bubble" hidden={!bubbleText.B}>
            <strong>{personB.name}</strong>
            <p>{bubbleText.B}</p>
          </div>
          <div className="cam-bar">
            <button className={preset === "wide" ? "chip active" : "chip"} type="button" onClick={() => chooseCamera("wide")}>全景</button>
            <button className={preset === "A" ? "chip active" : "chip"} type="button" onClick={() => chooseCamera("A")}>人物A特写</button>
            <button className={preset === "B" ? "chip active" : "chip"} type="button" onClick={() => chooseCamera("B")}>人物B特写</button>
            <button className={preset === "orbit" ? "chip active" : "chip"} type="button" onClick={() => chooseCamera("orbit")}>浪漫环绕</button>
            <button className="chip" type="button" onClick={snapshot}>拍一张约会合照</button>
          </div>
          {toast ? <div className="toast" role="status">{toast}</div> : null}
          {webglError ? <div className="toast">{webglError}</div> : null}
        </div>
      </div>
      <Panel
        personA={personA}
        personB={personB}
        venue={venue}
        customName={customName}
        vibe={vibe}
        phase={phase}
        note={note}
        log={log}
        manualSlot={manualSlot}
        draft={draft}
        sipText={customName ? "喝咖啡" : sipLabel(venue)}
        busy={busy}
        onSample={loadSamples}
        onVenue={(id) => {
          setVenue(id);
          setCustomName(null);
          worldRef.current?.setVenue(id);
        }}
        onVenueFile={(file) => void onVenueFile(file)}
        onVibe={setVibe}
        onPerson={(slot, next) => (slot === "A" ? setPersonA(next) : setPersonB(next))}
        onPhoto={(slot, file) => void onPhoto(slot, file)}
        onHeadFile={(slot, file) => void onGlb(slot, file, "blender-head")}
        onBodyFile={(slot, file) => void onGlb(slot, file, "blender-body")}
        onRestore={restore}
        onStart={startDate}
        onPause={() => {
          pausedRef.current = true;
          setPhase("paused");
        }}
        onResume={resume}
        onNext={nextChapter}
        onManualSlot={setManualSlot}
        onDraft={setDraft}
        onSay={sayManual}
        onAction={(action: ActionId) => worldRef.current?.playAction(manualSlot, action)}
        onTagLimit={() => showToast("性格标签最多三个")}
      />
      {settingsOpen ? <Settings info={engine} onClose={() => setSettingsOpen(false)} /> : null}
    </div>
  );
}
