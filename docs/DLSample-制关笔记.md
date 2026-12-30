# Dancing Line 原创关卡制作笔记

[DLCE 公开仓库](https://github.com/DL-Community/DancingLine-CommunityEdition)主要提供客户端下载与问题反馈。以下流程针对 [DLSample Remastered](https://github.com/NFr1e/DLSample-Remastered) 的 Unity 工程。现有资料未确认 DLCE 客户端能直接导入这种场景。

## 先做一段能凭听觉玩下来的路线

1. **挑一个有代表性的乐句。** 选一段既有舒缓部分又有密集部分的音乐。先标出乐句边界和最容易跟着点头的重音，再决定哪些音让玩家转弯，哪些音交给场景回应。先让玩家听懂一组节奏，重复时只改一处，例如把最后一个长弯拆成两个短弯。
2. **用简单路面试手感。** 先固定速度、路宽和镜头。密集弯前留一段能看见入口的直路。连续失败时，先判断是听不清落点、看不清路，还是路宽容不下正常误差。逐项调整，再加装饰。
3. **把空间变化留给乐句。** 例如长音时拉远相机，露出下一段桥；强拍时让两侧景物升起；进入连续转弯前让镜头停稳。密集段用明暗对比突出路沿，避免前景扫过线头。宝石可以提示走向，皇冠放在乐句结束后的平稳处，给复活后的玩家留出重新听拍的时间。

以上是设计建议。下面是从模板文档、源代码和示例数据核对的制作细节。

## 从时间换算到空间

匀速平地上，两次转弯之间的中心线长度等于速度乘以时间差。若按固定 BPM 设计，每拍时长为 60 ÷ BPM 秒。举例来说，120 BPM、每秒 12 个单位，一拍走 6 个单位，半拍走 3 个单位。提前或延后 50 毫秒，拐点就会相差 0.6 个单位。这个距离可以用来设计试跑误差，实际容错还取决于路宽、碰撞体和前几次转向的位置。

我核对了模板示例的 [节拍数据](https://github.com/NFr1e/DLSample-Remastered/blob/HEAD/Assets/DLSample/Levels/_Sample/BeatmapData_SampleLevel.asset) 和 [路径数据](https://github.com/NFr1e/DLSample-Remastered/blob/HEAD/Assets/DLSample/Levels/_Sample/PathGrapherAsset_SampleLevel.asset)。包括起点在内共有 183 个时间点，182 段路径的几何长度与按速度 12 推算的长度最大相差约 0.000055 个单位。示例没有变速或跳跃事件。这项核对只验证数据一致性，尚未在 Unity 中试玩。

## Unity 工作顺序

| 阶段 | 操作与检查 |
| --- | --- |
| 工程 | [项目版本文件](https://github.com/NFr1e/DLSample-Remastered/blob/HEAD/ProjectSettings/ProjectVersion.txt)记录 Unity 2022.3.62f3。[快速开始](https://nfr1e.github.io/docs/dl-sample/ch1_start)提到可能需另装 Odin Inspector。先确认示例场景可以运行。 |
| 建关 | 用 DLSample → CreateLevel 创建场景、LevelData、BeatmapData 和 PathGrapherAsset。核对 Gameplay 上的音源、音频、玩家和关卡引用。创建窗口里的音频用于计算关卡长度，仍要检查运行时绑定。[创建关卡](https://nfr1e.github.io/docs/dl-sample/ch3_createLevel) · [场景结构](https://nfr1e.github.io/docs/dl-sample/ch2_sampleScene) |
| 踩音 | 手动录制时临时开启 ForceGrounded，暂停后保存，再取消强制着地。导入 osu! 谱面时核对偏移，分别听开头、中段和尾段。若误差随时间变大，检查速度、时间基准和音频版本。[踩音教程](https://nfr1e.github.io/docs/dl-sample/ch5_beatmapData) · [导入窗口源码](https://github.com/NFr1e/DLSample-Remastered/blob/HEAD/Assets/DLSample/Scripts/Editor/ChartReader/UI/ChartReaderWindow.cs) |
| 铺路 | 玩家和 PathGrapher 的起点、方向序列、速度、重力要一致。用 PathBuilder 生成路面和引导线。Connected 模式在拐角重叠。自动铺路会跳过跳跃段和传送段，要检查起跳边缘、落地平台和传送出口。[路径工具](https://nfr1e.github.io/docs/dl-sample/ch6_pathGrapher) · [铺路实现](https://github.com/NFr1e/DLSample-Remastered/blob/HEAD/Assets/DLSample/Scripts/Editor/PathBuilder/Scripts/PathBuilderHelper.cs) |
| 事件 | 用 PathGrapherEventsSyncer 将路径事件注册到 GameplayTimer。变速段应分段计算位移。默认玩家只有在移动且着地时才接受转向，跳跃期间避免安排必点弯。[玩家移动逻辑](https://github.com/NFr1e/DLSample-Remastered/blob/HEAD/Assets/DLSample/Scripts/Runtime/Gameplay/Behaviours/GameplayPlayerMove.cs) |
| 运镜与收集 | [相机组件](https://github.com/NFr1e/DLSample-Remastered/blob/HEAD/Assets/DLSample/Scripts/Runtime/Gameplay/Behaviours/Camera/CameraFollower.cs)可平滑调整偏移、旋转、缩放和跟随速度。宝石靠触发器收集，皇冠检查点按时间触发。用 PathGrapherTransformMover 双向核对时间和位置，再检查复活朝向。[收集物教程](https://nfr1e.github.io/docs/dl-sample/ch4_collectables) |

## 验收清单

- [ ] 开头、中段、结尾各查一次音画同步。最后一个转弯、终点平台和结算时间分别核对。
- [ ] 用自动试玩检查事件顺序。绑定路径后，[自动控制器](https://github.com/NFr1e/DLSample-Remastered/blob/HEAD/Assets/DLSample/Scripts/Runtime/Gameplay/AutoPlayController.cs)可能在转向前直接校正位置和朝向，必须另做手动试跑。
- [ ] 关闭强制着地和自动试玩，分别试正常、略早、略晚的点击，重点测连续短弯、落地后的第一弯和变速出口。
- [ ] 逐个从皇冠复活，核对音乐、方向、镜头、机关和收集状态。检查暂停恢复以及从头重开。
- [ ] 用目标屏幕比例检查拐角预览、遮挡和画面流畅度。关掉引导线再试一次，找出只能靠背板通过的位置。
