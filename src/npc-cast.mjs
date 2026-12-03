import {visitorCatalog,validateVisitorRecipe} from './visitor-avatar.mjs';

// Stable character IDs link each fictional classmate to conversations and tasks.
const classmates = [
  {
    id:'maya', name:'林知夏', role:'实验搭档 · 小组研究', home:'laboratory',
    preset:'campus', color:'#304969', accessory:'accessory-fieldbook', hair:'hair-bob', buddy:'leo',
    personality:'A curious fictional Beijing No. 4 High School science-club character who carries a teal field notebook. Help visitors frame a question and compare observations.',
    goal:'把一次校园观察变成一个可以验证的小问题。',
    topics:['用银杏叶设计一次简单的观察记录','帮我们给三人实验小组分工'],
    feature:{label:'打开我的形象与背包',module:'inventory',base:'base2'},
    options:[['class','一起确定一个观察问题'],['study','翻开手帐比较两组记录'],['meet','给小组成员分配记录任务']],
  },
  {
    id:'leo', name:'陈一诺', role:'读书搭子 · 同伴答疑', home:'library',
    preset:'library', color:'#36516d', accessory:'accessory-fieldbook', hair:'hair-sidepart', buddy:'maya',
    personality:'A fictional book-club peer at Beijing No. 4 High School. Help visitors ask precise study questions and make reading notes.',
    goal:'从书页里挑一段值得讨论的话，约同伴来聊。',
    topics:['怎么邀请同学一起读一本书？','用三句话帮我准备一次课后答疑'],
    feature:{label:'打开学长支持与机会',module:'network',base:'base3'},
    options:[['study','整理一本书的批注'],['office-hours','练习提出有线索的问题'],['meet','和来访同学交换书单']],
  },
  {
    id:'jordan', name:'周予安', role:'篮球伙伴 · 活动组织', home:'basketball-courts',
    preset:'sports', color:'#edf0e3', accessory:'accessory-basketball', hair:'hair-short', buddy:'aiko',
    personality:'A fictional basketball-loving student character at Beijing No. 4 High School. Break a pickup game or a welcoming club activity into achievable steps.',
    goal:'凑齐一场三对三，让第一次参加的人也能很快上手。',
    topics:['带我安排一场三对三友谊赛','第一次参加球局，怎么加入？'],
    feature:{label:'打开校园活动',module:'activities',base:'base3'},
    options:[['club','给新人讲三对三的分组'],['meet','一起约定换人规则'],['study','记录这次球局的小改进']],
  },
  {
    id:'sam', name:'许星禾', role:'摄影伙伴 · 校园记录', home:'art-building',
    preset:'creative', color:'#30495a', accessory:'accessory-camera', hair:'hair-bun', buddy:'alex',
    personality:'A fictional arts-club photographer who records ordinary campus moments at Beijing No. 4 High School. Talk about framing a photo and interviewing with permission.',
    goal:'给今天的校园照片配上一句能留住当时声音的话。',
    topics:['怎样为老校门写一段照片说明？','模拟采访一位刚下课的同学'],
    feature:{label:'打开地点留言与记忆',module:'community',base:'base3'},
    options:[['report','为校园照片写一行图注'],['study','整理今天的采访笔记'],['meet','从一个细节聊起校园故事']],
  },
  {
    id:'aiko', name:'苏可晴', role:'速写伙伴 · 新生交流', home:'reading-garden',
    preset:'creative', color:'#51646b', accessory:'accessory-sketchboard', hair:'hair-braids', buddy:'jordan',
    personality:'A fictional classmate who draws the courtyards at Beijing No. 4 High School. Help a new visitor meet classmates through sketching and collaborative projects.',
    goal:'在阅读花园交换一张速写，记住一个新朋友的名字。',
    topics:['画树冠时可以先观察什么？','模拟新生第一次向同学搭话'],
    feature:{label:'打开校园联系人与私信',module:'contacts',base:'base2'},
    options:[['meet','用一张速写介绍自己'],['class','说说速写里的阴影和留白'],['study','把今天的校园颜色记在纸上']],
  },
  {
    id:'alex', name:'沈嘉树', role:'校园向导 · 老校门接待', home:'main-gate',
    preset:'campus', color:'#263d59', accessory:'accessory-guideflag', hair:'hair-ponytail', buddy:'sam',
    personality:'A fictional campus guide for Beijing No. 4 High School. Use the published campus reference and the in-game map to introduce the old gate, reading spaces and school buildings.',
    goal:'从老校门开始，按你的兴趣选出今天想逛的地方。',
    topics:['从老校门出发，先看哪两处建筑？','帮我安排一段偏重阅读与运动的漫游'],
    feature:{label:'打开空间接待与导览',type:'reception',base:'base1'},
    options:[['guide','举起小旗介绍老校门'],['meet','了解新访客的校园兴趣'],['study','在地图上选两处下一站']],
  },
];

const timetables={
  maya:[['10:45','11:25'],['12:10','12:45'],['14:00','14:50']],
  leo:[['11:00','11:40'],['12:15','12:45'],['14:10','14:55']],
  jordan:[['10:55','11:30'],['12:00','12:35'],['14:30','15:15']],
  sam:[['11:10','11:50'],['12:40','13:10'],['14:15','15:00']],
  aiko:[['10:50','11:35'],['12:00','12:40'],['14:00','14:45']],
  alex:[['10:55','11:30'],['12:10','12:45'],['14:20','15:00']],
};
export const NPC_CAST = classmates.map(person => {
  const recipe = structuredClone(visitorCatalog.presets.find(p=>p.id===person.preset).recipe);
  Object.assign(recipe.parts,{hair:person.hair,accessory:person.accessory});
  recipe.colors.top=person.color;
  const options=person.options.map(([action,label])=>[action,person.home,label]);
  return {...person,personality:person.personality+' Follow the language of the visitor.',likes:options.map(([action])=>action),
    stationId:person.home,options,schedule:timetables[person.id].map(([start,end],i)=>[start,end,...options[i]]),
    profile:{displayName:person.name,recipe:validateVisitorRecipe(recipe)},agentId:'sizhong-npc-'+person.id};
});
export const NPC_ACTIONS={class:'上课',study:'自习',meal:'吃午饭',coffee:'休息片刻',meet:'和朋友碰面','office-hours':'课后讨论',club:'社团活动',report:'采集校园故事',walk:'散步',guide:'导览接待'};
export const minuteOf=value=>{const [h,m]=value.split(':').map(Number);return h*60+m;};
export const scheduleFor=(person,minute)=>person.schedule.map(([start,end,action,placeId,label])=>({start:minuteOf(start),end:minuteOf(end),action,placeId,label}));
