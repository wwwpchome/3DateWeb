# 绘约

两张肖像，一场可以接管的立体约会。人物在街角咖啡馆、日落公园长椅和烛光餐厅里坐下、说话、做动作。没有密钥也能完整体验：内置写实头模与 PBR 场地、写实身体；填写 `TRIPO_API_KEY` 或 `MESHY_API_KEY` 后可用商业 Image-to-3D；对白默认识内置剧本，也可接 xAI Grok。

## 本地

```bash
npm install
npm test
npm run dev
```

打开后点「体验示例人物」，或上传 JPG / PNG / WebP。右侧可以换场地、性格、自动约会和手动台词。

## 可选密钥

只在服务端读取。未登录的访客不会走到这些接口。没有密钥时自动使用内置中文剧本，线上应用开箱即可玩。

| 变量 | 用途 |
| --- | --- |
| `TRIPO_API_KEY` | 优先。Tripo3D 写实 Image-to-3D 头模。 |
| `MESHY_API_KEY` | 次选。Meshy Image-to-3D 头模。 |
| `HEAD_3D_API_URL` | 第三选择。自建照片转 glB 地址。 |
| `HEAD_3D_API_KEY` | 可选的 Bearer 密钥。 |
| `XAI_API_KEY` | 用 xAI Grok 写对白（默认 `https://api.x.ai/v1`）。 |
| `XAI_BASE_URL` / `XAI_MODEL` | 可选。默认模型 `grok-3-mini`。 |
| `OPENAI_API_KEY` | 备选 OpenAI 兼容密钥。 |
| `OPENAI_BASE_URL` / `OPENAI_MODEL` | 可选。默认模型 `gpt-4o-mini`。 |

头模标签：「Tripo3D 写实头模」「Meshy 写实头模」「外部三维重建」「内置写实头模」。对白标签：「xAI Grok 对白」「云端对白」「内置对白」。

## Blender

场景和角色的约定写在 [docs/blender-workflow.md](docs/blender-workflow.md)。导出脚本是 `blender/export_venue_template.py`。页面里也可以直接上传 `.glb`。

照片重建的接口写在 [docs/head-reconstruction.md](docs/head-reconstruction.md)。网页里的「内置雕塑头模 / 内置对白」会打开同一份说明。
