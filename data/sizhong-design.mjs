// The placement coordinates describe the walkable game composition in metres.
export const school = {
  id: 'sizhong', spaceId: 'sizhong-beijing', sceneId: 'sizhong-outdoors',
  name: '北京四中 · 高中部', fullName: '北京市第四中学',
  address: '北京市西城区西黄城根北街甲2号',
  origin: 'https://bhsf.lezhiyun.com/cms/bjsz/jbxx.jhtml'
};
export const sources = [
  {id:'school-official',title:'北京市第四中学 · 基本信息',url:school.origin,usedFor:'校名、校址、历史和校园活动',credit:'北京市第四中学'},
  {id:'gate-gallery',title:'北京市第四中学 · 校园变迁',url:'https://bhsf.lezhiyun.com/cms/bjsz/xybq/index.jhtml',usedFor:'1928—1985年校门历史照片与门楼轮廓',credit:'北京市第四中学'},
  {id:'hex-classroom',title:'《建筑设计方法》· 图5-15 北京四中六角形教室组合',url:'https://jwc.hkxy.edu.cn/attachment/sites/item/2026_06/22_23/0d4cd5ab56fae9fd.pdf#page=134',usedFor:'教学楼蜂窝式六边形教室组合',credit:'教材图示'},
  {id:'campus-architecture',title:'北京市建筑志 · 北京四中校舍',url:'https://zjw.beijing.gov.cn/bjjs/gcjs/sznj/zjcg/sz/10934391/2021020215490162055.pdf#page=74',usedFor:'教学、图书、实验、礼堂、饮食与运动设施',credit:'北京市住房和城乡建设委员会'},
  {id:'historic-office',title:'央视 · 访北京四中师生与校友李敖',url:'https://www.cntv.cn/lm/523/51/51606.html',usedFor:'校友回忆中的老校长室与老校门',credit:'中央电视台'},
  {id:'library-official',title:'北京市第四中学 · 图书馆',url:'https://bhsf.lezhiyun.com/cms/bjsz/tsgjs/index.jhtml',usedFor:'阅读空间与读书活动',credit:'北京市第四中学'}
];

// Named exterior arrival points also serve the NPCs and guided walks.
export const buildings = [
  {id:'main-gate',name:'四中老校门',category:'student',kind:'gate',center:[-30,78],size:[29,3.5],angle:Math.PI/6,entry:[-30,85],height:16,floors:1,source:'gate-gallery',description:'学校的“校园变迁”保存了1928—1985年校门影像。看中央高拱、两旁小拱和层层出挑的砖檐；从中门穿过，便走上这座像素校园的林荫道。'},
  {id:'honeycomb-classrooms',name:'六角教室',category:'learning',kind:'honeycomb',center:[-54,-76],size:[74,23],entry:[-54,-60],height:12.8,floors:3,source:'hex-classroom',description:'四中教学楼的六边形教室以蜂窝方式组合。沿着楼前走一圈，可以从折线窗带与连续屋顶读出一间间教室的轮廓。'},
  {id:'teaching-wing',name:'庭院教学楼',category:'learning',kind:'court-wing',center:[-88,-38],size:[38,25],entry:[-88,-20],height:14.2,floors:4,source:'campus-architecture',description:'教学楼、连廊与内院是这段校园漫游的主角。浅色楼翼伸向庭院，可以沿外廊走到北侧的六角教室。'},
  {id:'laboratory',name:'科技实验楼',category:'learning',kind:'laboratory',center:[3,-74],size:[33,22],entry:[3,-59],height:16,floors:4,source:'campus-architecture',description:'科技实验楼承接四中的实验教学。在像素场景里，蓝绿色的实验窗带、西侧楼梯间和屋顶设备层标出了它的位置。'},
  {id:'library',name:'图书馆',category:'culture',kind:'library',center:[-86,9],size:[39,20],entry:[-86,24],height:12.2,floors:3,source:'library-official',description:'四中图书馆是校园的阅读空间。阅览窗外安排了一片树荫，适合在漫游中停步读书，或查看这里的校园活动。'},
  {id:'assembly-hall',name:'礼堂',category:'culture',kind:'auditorium',center:[-2,-22],size:[38,24],entry:[-2,-5],height:13.2,floors:2,source:'campus-architecture',description:'礼堂是四中校舍建筑群的一部分。这里把音乐会和集会放在同一屋檐下，台阶和门廊朝向教学庭院。'},
  {id:'historic-office',name:'老校长室',category:'culture',kind:'historic-house',center:[6,18],size:[24,11],entry:[6,28],height:7.1,floors:1,source:'historic-office',description:'老校长室与老校门一同留在四中校友的校园记忆里。游戏以一座灰瓦屋、木格窗和石台阶讲述这段校史。'},
  {id:'art-building',name:'艺术活动室',category:'culture',kind:'art-studio',center:[-84,56],size:[34,17],entry:[-84,69],height:8.8,floors:2,source:'school-official',description:'四中学生参加音乐、书画和摄影活动。游戏把这些活动聚在一座带北向采光窗的工作室里，走出门廊就是阅读小园。'},
  {id:'dining-hall',name:'学生食堂',category:'student',kind:'dining',center:[14,76],size:[30,18],entry:[14,64],height:8.7,floors:2,source:'campus-architecture',description:'四中校舍资料中记录了饭厅。在这座数字校园，暖色配餐厅与临街雨棚连成一排，午间从主路就能找到。'},
  {id:'gymnasium',name:'体育馆',category:'sport',kind:'gym',center:[76,-76],size:[52,25],entry:[76,-59],height:15,floors:1,source:'campus-architecture',description:'场馆服务日常体育教学与训练。沿着跑道北侧进入馆前广场，能看到大跨度屋顶和高处的一圈采光窗。'},
  {id:'swimming-hall',name:'游泳馆',category:'sport',kind:'pool',center:[82,81],size:[44,20],entry:[82,67],height:10.3,floors:1,source:'campus-architecture',description:'游泳是四中具有传统的体育项目之一。馆体以浅色屋顶、蓝绿色玻璃和连续天窗区分于操场另一端的体育馆。'}
];
export const outdoor = [
  {id:'teaching-court',name:'教学庭院',category:'landscape',center:[-43,-25],entry:[-43,-25],source:'hex-classroom',description:'几条步道在教学楼之间交会。树池、长椅和石砖拼花围出一块开敞的课间休息地。这里的位置按游戏路线编排。'},
  {id:'reading-garden',name:'阅读小园',category:'landscape',center:[-60,33],entry:[-60,33],source:'school-official',description:'图书馆旁的银杏和长椅围出安静的阅读角，是这张地图为四中读书活动创作的小园景。'},
  {id:'athletics-field',name:'田径场',category:'sport',center:[78,-8],entry:[78,-8],source:'campus-architecture',description:'红跑道绕过足球场，两端设有白色球门。游戏把跑道缩短为适合步行的尺度，从这里可以继续前往体育馆。'},
  {id:'basketball-courts',name:'篮球场',category:'sport',center:[78,48],entry:[78,48],source:'school-official',description:'篮球是四中长期开展的运动项目。两片露天球场并排布置，从场边往南走就到游泳馆。'}
];
export const sportField={center:[78,-8],width:64,length:82};
export const courts=[[42,37,31,20],[78,37,31,20]];
export const bounds=[-132,-112,132,113];
export const boundary=[[-118,-100],[112,-100],[119,-93],[119,93],[110,102],[-107,102],[-118,91],[-118,-100]];
export const pathLines=[
  [[-30,94],[-30,85],[-30,59],[-30,33],[-30,5],[-30,-48],[-30,-58]],
  [[-111,-57],[-90,-57],[-54,-57],[-30,-57],[3,-57],[34,-57],[76,-57],[108,-57]],
  [[-111,-12],[-86,-12],[-55,-12],[-43,-12],[-30,-12],[-21,-12]],
  [[-111,32],[-86,32],[-60,32],[-30,32],[12,32],[34,32],[112,32]],
  [[-111,69],[-84,69],[-60,69],[-30,69],[0,65],[14,64],[34,64],[82,64],[112,64]],
  [[-112,-91],[-112,-57],[-112,-12],[-112,32],[-112,69],[-112,85]],
  [[33,-91],[33,-57],[33,-12],[33,32],[33,64],[33,92]],
  [[112,-91],[112,-57],[112,-12],[112,32],[112,64],[112,90]],
  [[-59,-57],[-59,-12],[-59,12],[-60,32],[-60,69]],
  [[-30,-47],[-2,-47],[33,-47]], [[-30,-4],[-2,-4],[33,-4]],
  [[-30,94],[14,94],[82,94],[112,90]]
];

