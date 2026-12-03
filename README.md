# hyper space-Beijing4zhong

从三拱老校门进入北京四中高中部的立体像素校园。沿林荫道去六角教室上课，到老校长室看灰瓦校舍，或穿过操场找篮球队员。校园有 11 栋建筑、4 处室外地标、6 位虚构校园角色。

![校园像素场景](public/assets/coherent/overview-sizhong.png)

## 在这台电脑上打开

| 用途 | 本机入口 | 重新启动 |
| --- | --- | --- |
| 账号、社区、背包、私信和校园漫游 | [打开完整校园](http://127.0.0.1:6294/) | 双击 `START-SIZHONG-FULL.cmd` |
| 游客漫游、换装、导览和资料问答 | [打开游客校园](http://127.0.0.1:4294/) | 双击 `START-SIZHONG.cmd` |

首次进入时选择人物并保存。按 WASD 或方向键步行，拖动画面平移，点击建筑或地标列表查看详情。“导览”会带你沿校园步道逐站参观。手机可以用屏幕方向键走动，从“地标”面板选地点。“图鉴”收录了全部 15 处地点的像素插画。

完整校园的演示账号可在项目目录运行 `START-SIZHONG-FULL.cmd account` 后查看。校园资料接待使用已发布的学校资料。六位人物的自由问答需要配置模型服务。[完整服务、账号及重启说明](docs/DEPLOY-SIZHONG.md)

## 建筑与人物

老校门以学校公布的 1928—1985 年照片为参考，六角教室取自公开建筑图示，老校长室取自校史资料。庭院与运动设施按游戏路线重新编排，楼高、树木、未见立面按像素场景设计。地标详情内可直接查阅出处。[北京四中校园变迁](https://bhsf.lezhiyun.com/cms/bjsz/xybq/index.jhtml) · [场景设定与逐地点来源](data/sizhong-design.mjs)

角色配方包括四套默认穿搭和 44 个部件，八向动作由同一套像素绘制器生成。球、相机、画夹、导览旗等道具同时出现在编辑器、地图和人物索引中。校服配色参考学校公开报道，六位角色是为游戏创作的人物。[校服参考](https://edu.people.com.cn/n/2015/0101/c1053-26310429.html) · [八向人物图集](public/assets/avatars-sizhong/eight-view-board.png)

## 源码与复建

上游为 [MkaliezZ/Hyper-Dimension-Haidian v1.1.2](https://github.com/MkaliezZ/Hyper-Dimension-Haidian/tree/e7171d69114146d9e0f33a79d2030da24a5ad89c)。`base/` 包含完整的公共业务后端。本版的学校、空间和场景分别为 `sizhong`、`sizhong-beijing`、`sizhong-outdoors`，默认运行数据位于 `.local/sizhong-runtime`。

使用 Node.js 22.13 或更新版本，在本目录执行：

```sh
npm --prefix base ci --ignore-scripts --no-audit --no-fund
npm run build
npm test
npm run verify
npm start
```

改建筑、布局或学校文案后重新构建。构建同时产生通行几何、接待资料、颜色与深度瓦片、地点肖像及角色图集。完整后端的 Linux 依赖、Docker 镜像和数据卷见部署说明。

[历史验收记录](HANDOFF.md) · [校园全景原画](public/assets/coherent/overview-sizhong.png)

## 许可证

项目自有代码和原创素材采用 [Apache License 2.0](LICENSE)。嵌入的 Base 和其他第三方组件使用其各自许可证，详见[来源与许可](LICENSES.md)。校园名称用于标明场景原型，项目由开发者独立维护。
