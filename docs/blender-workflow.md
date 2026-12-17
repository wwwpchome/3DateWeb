# Blender 到绘约

绘约用 Three.js 读取 glTF 2.0 的 `.glb`。程序自带三座场景；你在 Blender 里做的场景和角色可以整段换上。

## 场景锚点

空物体的名字要能对上，大小写不敏感：

| 名字 | 作用 |
| --- | --- |
| `seat_A` | 人物 A 的髋部位置，本地 -Z 是面朝的方向 |
| `seat_B` | 人物 B |
| `camera_wide` | 全景机位，本地 -Z 指向看的位置 |
| `camera_A` | 人物 A 特写。自定义场景才会用这个锚点 |
| `camera_B` | 人物 B 特写 |

单位用米。座位大约高 0.5 米。若整个场景大于 80（多半是厘米）或小于 0.05（多半是毫米），加载时会换算并落到地面上。缺少的锚点会用咖啡馆的默认位置补上。

Blender 是 Z 轴朝上。脚本把 glTF 的 Y 轴朝上坐标换成 Blender 坐标，再用 `to_track_quat("-Z", "Y")` 让空物体的本地 -Z 对准目标。勾选导出的 Y-up 之后，Three.js 里的朝向和 Blender 里一致。

## 导出

仓库里的 `blender/export_venue_template.py` 会补上缺失锚点，并在当前 Blender 提供 Draco 选项时打开网格压缩。

保留你正在做的场景并导出：

```bash
blender your_scene.blend --background --python blender/export_venue_template.py -- --out venue.glb
```

生成一个带桌子和锚点的起步场景：

```bash
blender --background --python blender/export_venue_template.py -- --template --out cafe.glb
```

在网页右侧「载入 Blender 场景 .glb」。应用里的解码器只从本站的 `/draco/` 读取，不会去拉外部文件。

## 角色

人物卡可以分别上传头部 `.glb` 或全身 `.glb`。

- 头部会缩放到约 0.25 米高，接到脖子上。
- 全身会按身高放到地面上。程序身体会隐藏。
- 能跟着动作的骨骼，名字去掉符号后以这些结尾：`Head`、`RightArm`、`LeftArm`、`RightForeArm`、`LeftForeArm`。Mixamo 的 `mixamorig:RightArm` 可以认出来。
- 灯光和相机会从角色文件里去掉，避免把场景灯换掉。

内置角色是程序生成的，不依赖外部模型。Blender 文件是替换件，不是开场的前提。
