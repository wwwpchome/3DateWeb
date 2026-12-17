"use client";

import { BODY_LABEL, BODY_STYLES, GENDER_LABEL, GENDERS, HAIR_LABEL, HAIR_STYLES, PERSONALITY_TAGS, VENUE_LABEL, VENUES, VIBE_HINT, VIBE_LABEL, VIBES, type VenueId, type VibeId } from "@/lib/types";
import { HEAD_BADGE, type PersonState } from "./model";

type LogLine = { speaker: "A" | "B"; text: string };
type Phase = "ready" | "playing" | "paused" | "between";

export function Panel({
  personA,
  personB,
  venue,
  customName,
  vibe,
  phase,
  note,
  log,
  manualSlot,
  draft,
  sipText,
  busy,
  onSample,
  onVenue,
  onVenueFile,
  onVibe,
  onPerson,
  onPhoto,
  onHeadFile,
  onBodyFile,
  onRestore,
  onStart,
  onPause,
  onResume,
  onNext,
  onManualSlot,
  onDraft,
  onSay,
  onAction,
  onTagLimit,
}: {
  personA: PersonState;
  personB: PersonState;
  venue: VenueId;
  customName: string | null;
  vibe: VibeId;
  phase: Phase;
  note: string;
  log: LogLine[];
  manualSlot: "A" | "B";
  draft: string;
  sipText: string;
  busy: "A" | "B" | null;
  onSample: () => void;
  onVenue: (id: VenueId) => void;
  onVenueFile: (file: File) => void;
  onVibe: (id: VibeId) => void;
  onPerson: (slot: "A" | "B", next: PersonState) => void;
  onPhoto: (slot: "A" | "B", file: File) => void;
  onHeadFile: (slot: "A" | "B", file: File) => void;
  onBodyFile: (slot: "A" | "B", file: File) => void;
  onRestore: (slot: "A" | "B") => void;
  onStart: () => void;
  onPause: () => void;
  onResume: () => void;
  onNext: () => void;
  onManualSlot: (slot: "A" | "B") => void;
  onDraft: (value: string) => void;
  onSay: () => void;
  onAction: (action: "wave" | "nod" | "sip" | "blush" | "heart" | "lean") => void;
  onTagLimit: () => void;
}) {
  return (
    <aside className="panel">
      <header className="panel-head">
        <h2>绘约</h2>
        <p className="lede">两张肖像，一场可以亲手接管的立体约会。示例人物已经就座，换照片、换场地、换一句台词都可以。</p>
      </header>
      <button className="primary" type="button" onClick={onSample}>体验示例人物</button>
      <p className="consent">请只上传你有权使用的肖像。未连接外部重建时，照片只留在这台浏览器里。</p>

      <section className="block">
        <h3>场景</h3>
        <div className="venue-grid">
          {VENUES.map((id) => (
            <button key={id} className={venue === id && !customName ? "venue on" : "venue"} type="button" onClick={() => onVenue(id)}>
              <strong>{VENUE_LABEL[id]}</strong>
              <span>{id === "cafe" ? "暖吊灯、木桌和窗边的街灯。" : id === "park" ? "金色晚霞、长椅和湖面。" : "烛火、酒杯和夜里的城市。"}</span>
            </button>
          ))}
        </div>
        {customName ? <p className="hint">当前是自定义场景：{customName}</p> : null}
        <div className="file-row">
        <label className="ghost">
          载入 Blender 场景 .glb
          <input className="sr" type="file" accept=".glb,model/gltf-binary" onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) onVenueFile(file);
          }} />
        </label>
        </div>
      </section>

      <section className="block">
        <h3>自动约会</h3>
        <div className="vibe-grid">
          {VIBES.map((id) => (
            <button key={id} className={vibe === id ? "vibe on" : "vibe"} type="button" onClick={() => onVibe(id)}>
              <strong>{VIBE_LABEL[id]}</strong>
              <span>{VIBE_HINT[id]}</span>
            </button>
          ))}
        </div>
        <div className="row">
          {phase !== "playing" && phase !== "paused" ? <button className="primary" type="button" onClick={onStart}>开始自动约会</button> : null}
          {phase === "playing" ? <button className="primary secondary" type="button" onClick={onPause}>暂停</button> : null}
          {phase === "paused" ? <button className="primary" type="button" onClick={onResume}>继续</button> : null}
          {phase === "between" ? <button className="primary secondary" type="button" onClick={onNext}>再来一段</button> : null}
        </div>
        {note ? <p className="note">{note}</p> : null}
        {log.length ? (
          <ol className="log">
            {log.map((line, index) => (
              <li key={`${index}-${line.text}`}>
                <span>{line.speaker === "A" ? personA.name : personB.name}</span>
                {line.text}
              </li>
            ))}
          </ol>
        ) : null}
      </section>

      <section className="block">
        <h3>手动接管</h3>
        <div className="seg">
          <button className={manualSlot === "A" ? "on" : ""} type="button" onClick={() => onManualSlot("A")}>{personA.name}</button>
          <button className={manualSlot === "B" ? "on" : ""} type="button" onClick={() => onManualSlot("B")}>{personB.name}</button>
        </div>
        <label className="field">
          这一句由{manualSlot === "A" ? personA.name : personB.name}来说
          <textarea maxLength={80} value={draft} onChange={(event) => onDraft(event.target.value)} placeholder="写一句想让 ta 说的话" />
        </label>
        <button className="primary" type="button" onClick={onSay}>说这句话</button>
        <div className="action-grid" style={{ marginTop: 8 }}>
          <button className="action" type="button" onClick={() => onAction("wave")}>挥手打招呼</button>
          <button className="action" type="button" onClick={() => onAction("nod")}>微笑点头</button>
          <button className="action" type="button" onClick={() => onAction("sip")}>{sipText}</button>
          <button className="action" type="button" onClick={() => onAction("blush")}>害羞</button>
          <button className="action" type="button" onClick={() => onAction("heart")}>送花 / 比心</button>
          <button className="action" type="button" onClick={() => onAction("lean")}>靠近一点</button>
        </div>
      </section>

      <PersonCard slot="A" title="人物 A" person={personA} busy={busy === "A"} onChange={(next) => onPerson("A", next)} onPhoto={(file) => onPhoto("A", file)} onHeadFile={(file) => onHeadFile("A", file)} onBodyFile={(file) => onBodyFile("A", file)} onRestore={() => onRestore("A")} onTagLimit={onTagLimit} />
      <PersonCard slot="B" title="人物 B" person={personB} busy={busy === "B"} onChange={(next) => onPerson("B", next)} onPhoto={(file) => onPhoto("B", file)} onHeadFile={(file) => onHeadFile("B", file)} onBodyFile={(file) => onBodyFile("B", file)} onRestore={() => onRestore("B")} onTagLimit={onTagLimit} />
    </aside>
  );
}

function PersonCard({
  slot,
  title,
  person,
  busy,
  onChange,
  onPhoto,
  onHeadFile,
  onBodyFile,
  onRestore,
  onTagLimit,
}: {
  slot: "A" | "B";
  title: string;
  person: PersonState;
  busy: boolean;
  onChange: (next: PersonState) => void;
  onPhoto: (file: File) => void;
  onHeadFile: (file: File) => void;
  onBodyFile: (file: File) => void;
  onRestore: () => void;
  onTagLimit: () => void;
}) {
  const patch = (partial: Partial<PersonState>) => onChange({ ...person, ...partial });
  return (
    <section className="person">
      <div className="person-top">
        <div className="thumb">
          <img alt="" src={person.previewUrl} style={{ transform: `translate(${person.crop.x * 28}%, ${person.crop.y * 28}%) scale(${person.crop.zoom})` }} />
        </div>
        <div>
          <h4>{title}</h4>
          <span className="badge">{busy ? "正在生成写实 3D 人头…" : HEAD_BADGE[person.headKind]}</span>
        </div>
      </div>
      <label className="field">
        名字
        <input type="text" maxLength={16} value={person.name} onChange={(event) => patch({ name: event.target.value })} />
      </label>
      <label className="field">
        性别 / 体态
        <div className="seg">
          {GENDERS.map((gender) => (
            <button key={gender} className={person.gender === gender ? "on" : ""} type="button" onClick={() => patch({ gender })}>{GENDER_LABEL[gender]}</button>
          ))}
        </div>
      </label>
      <div className="seg" style={{ marginTop: 8 }}>
        {BODY_STYLES.map((body) => (
          <button key={body} className={person.body === body ? "on" : ""} type="button" onClick={() => patch({ body })}>{BODY_LABEL[body]}</button>
        ))}
      </div>
      <label className="field">
        衣服颜色
        <input type="color" value={person.outfit} onChange={(event) => patch({ outfit: event.target.value })} />
      </label>
      <label className="field">
        发型
        <select value={person.hair} onChange={(event) => patch({ hair: event.target.value as PersonState["hair"] })}>
          {HAIR_STYLES.map((hair) => <option key={hair} value={hair}>{HAIR_LABEL[hair]}</option>)}
        </select>
      </label>
      <div className="tags" aria-label={`${title}的性格`}>
        {PERSONALITY_TAGS.map((tag) => {
          const on = person.tags.includes(tag);
          return (
            <button
              key={tag}
              className={on ? "tag on" : "tag"}
              type="button"
              aria-pressed={on}
              onClick={() => {
                if (on) patch({ tags: person.tags.filter((item) => item !== tag) });
                else if (person.tags.length < 3) patch({ tags: [...person.tags, tag] });
                else onTagLimit();
              }}
            >
              {tag}
            </button>
          );
        })}
      </div>
      <label className="field">取景缩放<input type="range" min={1} max={2.2} step={0.02} value={person.crop.zoom} onChange={(event) => patch({ crop: { ...person.crop, zoom: Number(event.target.value) } })} /></label>
      <label className="field">左右<input type="range" min={-0.45} max={0.45} step={0.01} value={person.crop.x} onChange={(event) => patch({ crop: { ...person.crop, x: Number(event.target.value) } })} /></label>
      <label className="field">上下<input type="range" min={-0.45} max={0.45} step={0.01} value={person.crop.y} onChange={(event) => patch({ crop: { ...person.crop, y: Number(event.target.value) } })} /></label>
      <div className="file-row">
        <label className="ghost">
          上传肖像
          <input className="sr" type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) onPhoto(file);
          }} />
        </label>
        <label className="ghost">
          上传头部 .glb
          <input className="sr" type="file" accept=".glb,model/gltf-binary" onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) onHeadFile(file);
          }} />
        </label>
        <label className="ghost">
          上传全身 .glb
          <input className="sr" type="file" accept=".glb,model/gltf-binary" onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) onBodyFile(file);
          }} />
        </label>
        <button className="ghost" type="button" onClick={onRestore}>恢复生成形象</button>
      </div>
      <p className="hint">{slot === "A" ? "人物 A 坐在画面左侧。" : "人物 B 坐在画面右侧。"} 取景只影响写实头模上的肖像贴图。</p>
    </section>
  );
}
