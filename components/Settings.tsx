"use client";

type EngineInfo = {
  viewer: string;
  head: { label: string; active: string };
  dialogue: { label: string; active: string };
};

export function Settings({ info, onClose }: { info: EngineInfo; onClose: () => void }) {
  return (
    <div className="drawer-back" onClick={onClose}>
      <aside className="drawer" onClick={(event) => event.stopPropagation()} role="dialog" aria-label="连接真实三维引擎">
        <button className="ghost" type="button" onClick={onClose}>关闭</button>
        <h2>连接真实三维引擎</h2>
        <p>
          现在的头模是「{info.head.label}」，对白是「{info.dialogue.label}」。不填任何密钥时，照片在浏览器里雕塑成头，对白由内置剧本演出。
        </p>
        <p>
          {info.viewer === "guest"
            ? "未登录时只会使用内置引擎，这样公开链接也不会消耗你的模型额度。"
            : info.viewer === "signed-in"
              ? "已识别登录身份。密钥只在服务端使用，外部重建和云端对白只对登录用户开放。"
              : "这是本地预览。没有密钥时走内置雕塑和内置对白。"}
        </p>
        <h3>云端对白（xAI Grok）</h3>
        <p>
          在应用的 Secrets 卡片里填写密钥，不要把密钥写进仓库或聊天。优先使用 xAI；没有
          <code>XAI_API_KEY</code> 时才会尝试 OpenAI 兼容密钥；两者都没有则继续用内置中文剧本。
        </p>
        <ul>
          <li><code>XAI_API_KEY</code>：xAI（Grok）密钥。默认走 <code>https://api.x.ai/v1</code>，模型默认 <code>grok-3-mini</code>。</li>
          <li><code>XAI_BASE_URL</code>：可选。自定义 xAI 兼容网关。</li>
          <li><code>XAI_MODEL</code>：可选。例如 <code>grok-3-mini</code>。</li>
          <li><code>OPENAI_API_KEY</code>：备选。OpenAI 或兼容服务的密钥。</li>
          <li><code>OPENAI_BASE_URL</code>：可选。兼容接口的根地址；留空则使用 OpenAI 官方地址。</li>
        </ul>
        <h3>照片转三维头模</h3>
        <p>
          设置 <code>HEAD_3D_API_URL</code> 为你自己的 GPU 服务或 Tripo / Meshy / DECA 适配器的完整地址，例如 <code>https://your-gpu.example/reconstruct</code>。
          可选 <code>HEAD_3D_API_KEY</code>，服务端会以 <code>Bearer</code> 带上。请求体是 JSON：
        </p>
        <pre>{`{ "imageBase64": "...", "mimeType": "image/jpeg", "fileName": "portrait" }`}</pre>
        <p>响应可以是 <code>model/gltf-binary</code>，或 JSON <code>{`{ "glbBase64": "..." }`}</code>。失败时页面会继续使用雕塑头模。</p>
        <p>
          一台 RTX 4060 可以用仓库里的 FastAPI 工人先把契约跑通，再把 <code>reconstruct_image</code> 换成真正的重建模型。
          <a href="/files/head-worker.py"> 下载 head-worker.py</a>
        </p>
        <h3>Blender 场景和角色</h3>
        <p>
          场景导出成 Draco 压缩的 <code>.glb</code>，并带上名为 <code>seat_A</code>、<code>seat_B</code>、<code>camera_wide</code>、<code>camera_A</code>、<code>camera_B</code> 的空物体。空物体的本地 -Z 指向被看的位置。角色骨骼可用 Head、RightArm、LeftArm、RightForeArm、LeftForeArm。
        </p>
        <p>
          <a href="/guide">看完整工作流</a>
          {" · "}
          <a href="/files/export-venue-template.py">下载 Blender 导出脚本</a>
        </p>
      </aside>
    </div>
  );
}
