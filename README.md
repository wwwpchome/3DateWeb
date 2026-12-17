# 绘约

两张肖像，一场可以接管的立体约会。人物在街角咖啡馆、日落公园长椅和烛光餐厅里坐下、说话、做动作。没有密钥也能完整体验：头模在浏览器里雕塑，对白由内置中文剧本演出。

## 本地

```bash
npm install
npm test
npm run dev
```

打开后点「体验示例人物」，或上传 JPG / PNG / WebP。右侧可以换场地、性格、自动约会和手动台词。

## 可选密钥

只在服务端读取。未登录的访客不会走到这些接口。

| 变量 | 用途 |
| --- | --- |
| `OPENAI_API_KEY` | 用兼容 Chat Completions 的模型写对白。缺省仍用内置剧本。 |
| `OPENAI_BASE_URL` | 可选网关。留空则用 `https://api.openai.com/v1`。 |
| `HEAD_3D_API_URL` | 照片转 glB 的完整地址。 |
| `HEAD_3D_API_KEY` | 可选的 Bearer 密钥。 |

默认模型名是 `gpt-4o-mini`。自建进程时可以用 `OPENAI_MODEL` 换模型。

## Blender

场景和角色的约定写在 [docs/blender-workflow.md](docs/blender-workflow.md)。导出脚本是 `blender/export_venue_template.py`。页面里也可以直接上传 `.glb`。

照片重建的接口写在 [docs/head-reconstruction.md](docs/head-reconstruction.md)。网页里的「内置雕塑头模 / 内置对白」会打开同一份说明。
