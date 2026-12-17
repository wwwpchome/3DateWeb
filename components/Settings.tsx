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
        <h2>写实三维与云端对白</h2>
        <p>
          现在的头模是「{info.head.label}」，对白是「{info.dialogue.label}」。不填密钥时，照片在浏览器里雕塑成写实头，对白由内置剧本演出；场地与身体已是 PBR 写实版本。
        </p>
        <p>
          {info.viewer === "guest"
            ? "公开链接也可使用已配置的商业 Image-to-3D 密钥（有速率限制）。云端对白仍建议登录后使用。"
            : info.viewer === "signed-in"
              ? "已识别登录身份。密钥只在服务端使用。"
              : "这是本地预览。没有密钥时走内置写实雕塑和内置对白。"}
        </p>
        <h3>商业写实 3D 人头</h3>
        <p>
          在应用 Secrets 卡片填写其一即可（优先顺序如下）。上传肖像后会自动生成并接到脖子上：
        </p>
        <ul>
          <li><code>TRIPO_API_KEY</code>：Tripo3D 官方 Image-to-3D（推荐）。</li>
          <li><code>MESHY_API_KEY</code>：Meshy Image-to-3D。</li>
          <li><code>HEAD_3D_API_URL</code>：自建 / Tripo / Meshy 适配器完整地址；可选 <code>HEAD_3D_API_KEY</code>。</li>
        </ul>
        <p>生成过程较长时界面会提示「正在用 Tripo3D / Meshy 生成写实 3D 人头…」。失败时自动退回内置写实头模。</p>
        <h3>云端对白（xAI Grok）</h3>
        <ul>
          <li><code>XAI_API_KEY</code>：优先。默认 <code>https://api.x.ai/v1</code>，模型 <code>grok-3-mini</code>。</li>
          <li><code>OPENAI_API_KEY</code>：备选 OpenAI 兼容密钥。</li>
        </ul>
        <p>公开应用若绑定的是团队密钥，需改为个人密钥或把应用设为 private/team 才能生效。</p>
        <h3>Blender 场景和角色</h3>
        <p>
          场景导出成 Draco 压缩的 <code>.glb</code>，并带上名为 <code>seat_A</code>、<code>seat_B</code>、<code>camera_wide</code>、<code>camera_A</code>、<code>camera_B</code> 的空物体。
          角色骨骼可用 Head、RightArm、LeftArm、RightForeArm、LeftForeArm。页面仍支持「载入 Blender 场景 .glb」与自定义头/身 .glb。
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
