import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "工作流 · 绘约" };

export default function GuidePage() {
  return (
    <div className="guide">
      <article className="guide-wrap">
        <p><Link href="/">回到约会现场</Link></p>
        <h1>把 Blender 和真实头模接进来</h1>
        <p>
          绘约打开就能玩。示例人物林晓舟和周予白坐在咖啡馆里，对白不用密钥。下面是以后换成你自己的场景、角色和 GPU 重建时要接的口。
        </p>
        <h2>现场里有什么</h2>
        <ul>
          <li>街角咖啡馆、日落公园长椅、烛光餐厅可以随时切换。</li>
          <li>全景、人物 A 特写、人物 B 特写、浪漫环绕，也可以直接拖动轨道。</li>
          <li>自动约会有初次见面、暧昧约会、老友重逢、情侣纪念日。随时暂停，选中一个人写台词，或让 ta 挥手、点头、喝一杯、害羞、送花、靠近。</li>
          <li>「拍一张约会合照」会下载当前画面和台词。</li>
          <li>语音开关使用浏览器的中文朗读，默认关闭。</li>
        </ul>
        <h2>场景文件</h2>
        <p>
          导出 glTF 二进制 <code>.glb</code>，单位用米。空物体 <code>seat_A</code>、<code>seat_B</code>、<code>camera_wide</code>、<code>camera_A</code>、<code>camera_B</code> 的本地 -Z 指向要看的位置。脚本在缺锚点时会补上，并尽量打开 Draco。
        </p>
        <pre>{`blender your_scene.blend --background --python blender/export_venue_template.py -- --out venue.glb`}</pre>
        <p>
          <a href="/files/export-venue-template.py">下载 export_venue_template.py</a>
        </p>
        <h2>角色文件</h2>
        <p>
          头部或全身都可以在人物卡里上传。全身骨骼若带有 Head、RightArm、LeftArm、RightForeArm、LeftForeArm（Mixamo 那种带前缀的名字也可以），挥手和点头会作用在骨骼上。
        </p>
        <h2>照片</h2>
        <p>
          没接商业服务时，肖像只在这台浏览器里被裁切、柔和贴到解剖写实头上，并用分层三维发型与肤色接上脖子。请只上传你有权使用的照片。
        </p>
        <p>
          商业写实头：在 Secrets 卡片填写 <code>TRIPO_API_KEY</code>（优先）或 <code>MESHY_API_KEY</code>。也可填自建 <code>HEAD_3D_API_URL</code> 与可选 <code>HEAD_3D_API_KEY</code>。地址只能服务端配置。工人示例：
        </p>
        <p><a href="/files/head-worker.py">下载 head-worker.py</a></p>
        <h2>对白</h2>
        <p>
          优先在应用 Secrets 卡片填写 <code>XAI_API_KEY</code>（默认 <code>https://api.x.ai/v1</code>，模型默认 <code>grok-3-mini</code>；可用 <code>XAI_BASE_URL</code> / <code>XAI_MODEL</code> 覆盖）。
          没有 xAI 密钥时，再尝试 <code>OPENAI_API_KEY</code> 与可选的 <code>OPENAI_BASE_URL</code>。
          云端对白只给已登录用户；没有密钥或访客未登录时，使用同一套内置中文剧本，台词会带上两人的名字、性格和当前场地。
        </p>
      </article>
    </div>
  );
}
