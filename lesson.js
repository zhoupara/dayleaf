const waveform = [83, 90, 90, 85, 82, 86, 65, 74, 81, 92, 69, 67, 74, 74, 16, 10, 10, 87, 85, 80, 40, 80, 89, 77, 44, 85, 93, 82, 89, 80, 85, 63, 71, 70, 16, 10, 10, 90, 99, 84, 73, 94, 83, 86, 80, 83, 68, 65, 39, 10, 10, 91, 94, 93, 76, 72, 76, 76, 59, 89, 87, 76, 86, 66, 63, 83, 68, 78, 69, 79, 74, 74, 72, 79, 61, 44, 11, 10, 32, 93, 85, 26, 76, 56, 49, 11, 10, 11, 83, 86, 80, 70, 69, 68, 44, 80, 94, 71, 82, 69, 76, 56, 72, 74, 31, 10, 10, 82, 86, 86, 71, 78, 79, 80, 80, 80, 85, 92, 54, 80, 67, 45, 10, 10, 58, 93, 100, 85, 85, 81, 66, 77, 65, 50, 11, 10, 11, 89, 76, 74, 90, 67, 91, 62, 77, 80, 75, 79, 78, 77, 77, 61, 50, 16, 10, 11, 90, 94, 90, 82, 66, 86, 78, 69, 77, 74, 63, 46, 11, 10, 21, 92, 83, 86, 69, 68, 15, 10, 11, 88, 91, 85, 63, 78, 71, 89, 50, 72, 83, 72, 85, 82, 66, 57, 99, 78, 84, 77, 55, 28, 10, 10, 76, 94, 86, 85, 76, 83, 66, 68, 65, 86, 74, 76, 77, 22, 10, 10, 98, 96, 98, 96, 73, 83, 80, 72, 71, 61, 14, 10, 11, 90, 99, 67, 76, 79, 66, 78, 74, 74, 69, 39, 11, 10, 10];
const sentences = [
  { start: 0.1, en: "Have you ever been stuck on a problem, only to find the answer on a walk?" },
  { start: 5.06, en: "You leave your desk, turn the corner, and suddenly a fresh idea pops into your head." },
  { start: 11.07, en: "It turns out that the walk itself might be part of the reason." },
  { start: 15.32, en: "In a study at Stanford University, researchers asked people to come up with unusual uses for everyday objects." },
  { start: 23.5, en: "Take a brick, for instance." },
  { start: 26.26, en: "You could use it to hold a door open, or warm it in the sun and use it to heat your bed." },
  { start: 32.16, en: "People generally produced more creative ideas while walking than while sitting." },
  { start: 37.27, en: "What was surprising was how little the scenery mattered." },
  { start: 40.98, en: "Even people who walked on a treadmill facing a blank wall came up with more ideas." },
  { start: 46.72, en: "And the effect lasted for a while after they sat back down." },
  { start: 51.14, en: "There was a catch, though." },
  { start: 53.62, en: "When people had to narrow down their options and find a single correct answer, walking was less helpful." },
  { start: 60.59, en: "So the next time you need a title for a story, take a short walk." },
  { start: 65.4, en: "Let a few possibilities float around in your head." },
  { start: 69.22, en: "You can always pick your favorite when you get back to your desk." },
];
const translations = [
  "你有没有过这样的经历？被一个问题难住，却在散步时找到了答案。",
  "你离开书桌，拐过街角，脑子里突然冒出一个新点子。",
  "原来，散步这个动作本身可能就是原因之一。",
  "在斯坦福大学的一项研究中，研究人员请大家想想日常物品有哪些不寻常的用途。",
  "就拿一块砖来说吧。",
  "你可以用它抵住门，也可以把它放在太阳下晒热，再用来暖床。",
  "人们在走动时想出的创意通常比坐着时更多。",
  "令人意外的是，周围的景色竟然没多大影响。",
  "就连那些对着一面白墙在跑步机上行走的人，也想出了更多点子。",
  "而且，在他们重新坐下后，这种效果还持续了一段时间。",
  "不过，这里面有个限制。",
  "当人们需要缩小选择范围、找到唯一正确答案时，走路的帮助就没那么大了。",
  "所以下次你需要给故事起标题时，出去走一小段路吧。",
  "让几个备选的点子在脑子里转一转。",
  "等回到书桌前，再挑出最喜欢的那个也来得及。"
];

const expressions = [
  { phrase: "stuck on", term: "be stuck on", meaning: "被……难住，卡在某处", note: "这里是 be stuck on a problem。说自己一道题做不下去时，可以用 I’m stuck on the last question." },
  { phrase: "only to find", meaning: "却发现，结果竟然发现", note: "only to + 动词原形放在句末，常用来引出意料之外的结果。这里的意外是离开书桌之后反而找到了答案。" },
  { phrase: "pops into your head", term: "pop into your head", meaning: "突然出现在脑海里", note: "主语通常是想法、名字或画面。比如 Her name just popped into my head. 我突然想起了她的名字。" },
  { phrase: "It turns out that", meaning: "原来……，结果表明……", note: "用来揭示后来才知道的事实。在口语里常省略 that，例如 It turns out we live on the same street." },
  { phrase: "come up with", meaning: "想出，提出", note: "后面常接 idea、plan 或 solution。过去式是 came up with，文中说到跑步机实验时又用了一次。" },
  { phrase: "for instance", meaning: "例如，比如", note: "Take …, for instance. 是个很顺手的举例句型。试着把 a brick 换成身边的一样东西。" },
  { phrase: "scenery", meaning: "景色，风景", note: "scenery 是不可数名词。这里 how little the scenery mattered 表示景色对结果的影响很小。" },
  { phrase: "treadmill", meaning: "跑步机", note: "在跑步机上用 on a treadmill。后面的 facing a blank wall 补充说明参与者走路时面朝一堵空白的墙。" },
  { phrase: "a catch", meaning: "隐藏的限制，不利条件", note: "听到一个好得令人难以置信的提议时，可以问 What’s the catch? 有什么附加条件吗？" },
  { phrase: "narrow down", meaning: "缩小范围，减少选项", note: "可以说 narrow down the options，也可以把宾语放在中间。代词放中间，例如 We narrowed it down to two choices." },
  { phrase: "float around", meaning: "飘荡，盘旋", note: "这里形容点子在脑海中飘来飘去。let + 宾语 + 动词原形，所以 float 前面不用 to。" }
];

const structures = [
  { index: 0, name: "Have you ever …, only to …?", note: "先问对方有没有过某种经历，再用 only to 引出意外的结果。跟读时，可以在 problem 后面稍作停顿。" },
  { index: 6, name: "while walking 与 while sitting", note: "两处 while 后面都省略了 they were。把句子补全，就能看出比较的是同一群人在走路和坐着时的表现。" },
  { index: 7, name: "What was surprising was …", note: "第一个 was 属于主语从句。把 What was surprising 整体换成 The surprise，再读一遍，句子的主干就清楚了。" }
];
