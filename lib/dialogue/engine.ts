import type { ActionId, ScriptLine, ScriptRequest, VibeId, VenueId } from "../types";

type Voice = "calm" | "humor" | "literary" | "shy" | "bright" | "tsun";
type Names = { a: string; b: string; place: string; detail: string; drink: string };
type LineFn = (n: Names) => string;
type Pool = { calm: LineFn[] } & Partial<Record<Exclude<Voice, "calm">, LineFn[]>>;
type Beat = { speaker: "A" | "B"; action?: ActionId; pool: Pool };

const DETAILS: Record<VenueId, string[]> = {
  cafe: ["窗边的灯光是暖的", "拿铁上还浮着细沫", "空气里有烘焙的香味", "角落的绿植正对着光"],
  park: ["晚霞把长椅照成蜂蜜色", "湖面折着一块柔软的金", "风里有草叶的味道", "树影在肩上轻轻动"],
  restaurant: ["烛火刚好跳了一下", "窗外的城市亮起来了", "杯沿挂着一点细光", "桌上的玫瑰很安静"],
};

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick<T>(rng: () => number, list: T[]): T {
  return list[Math.floor(rng() * list.length)]!;
}

export function voiceOf(tags: string[]): Voice {
  if (tags.includes("傲娇")) return "tsun";
  if (tags.includes("幽默")) return "humor";
  if (tags.includes("文艺")) return "literary";
  if (tags.includes("内向")) return "shy";
  if (tags.includes("热情") || tags.includes("阳光")) return "bright";
  return "calm";
}

function say(rng: () => number, voice: Voice, pool: Pool, names: Names): string {
  const list = voice !== "calm" && pool[voice]?.length ? pool[voice]! : pool.calm;
  return pick(rng, list)(names);
}

function placeOf(venue: VenueId): string {
  if (venue === "cafe") return "这家咖啡馆";
  if (venue === "park") return "这个公园";
  return "这间餐厅";
}

function drinkOf(venue: VenueId): string {
  if (venue === "cafe") return "咖啡";
  if (venue === "park") return "热饮";
  return "红酒";
}

function namesFor(speaker: "A" | "B", req: ScriptRequest, detail: string): Names {
  const base = {
    place: placeOf(req.venue),
    detail,
    drink: drinkOf(req.venue),
  };
  if (speaker === "A") return { ...base, a: req.nameA, b: req.nameB };
  return { ...base, a: req.nameB, b: req.nameA };
}

const hello = (n: Names) => `你好，${n.b}。我是${n.a}。${n.detail}。`;
const helloHumor = (n: Names) => `你好，我是${n.a}。我答应自己别挥太用力，还是先打招呼。`;
const helloLiterary = (n: Names) => `你好，${n.b}。我是${n.a}。${n.detail}，时间好像慢了一点。`;
const helloShy = (n: Names) => `你好……我是${n.a}。我来得有点早，把位子留好了。`;
const helloBright = (n: Names) => `嗨，${n.b}！我是${n.a}。终于见到你。${n.detail}。`;
const helloTsun = (n: Names) => `你就是${n.b}吧。我是${n.a}。这个位子……只是刚好。`;

const OPEN: Record<VibeId, Beat[]> = {
  first: [
    { speaker: "A", action: "wave", pool: { calm: [hello, (n) => `${n.b}你好，我是${n.a}。${n.place}比我想象中更安静。`], humor: [helloHumor], literary: [helloLiterary], shy: [helloShy], bright: [helloBright], tsun: [helloTsun] } },
    { speaker: "B", action: "nod", pool: { calm: [(n) => `${n.b}你好，我是${n.a}。一进来就看见你，心里稳了一点。`, (n) => `我是${n.a}。路上还在想第一句说什么，见到你就没那么紧了。`], humor: [(n) => `我是${n.a}。我把开场白背熟了，结果一看见你就忘了。`], literary: [(n) => `我是${n.a}。${n.detail}，你坐在里面刚刚好。`], shy: [(n) => `你好，我是${n.a}。我有点紧张，不过看见你就好一些。`], bright: [(n) => `${n.b}！我是${n.a}。这见面比消息里还让人高兴。`], tsun: [(n) => `嗯，我是${n.a}。我没有特意打扮……你别看太久。`] } },
    { speaker: "A", pool: { calm: [(n) => `要不要先坐一会儿？今天不用赶时间。`, (n) => `你随便看菜单。我想把第一面放得慢一点。`] } },
    { speaker: "B", action: "sip", pool: { calm: [(n) => `好。先喝一口${n.drink}，人会比较像自己。`, (n) => `热的就好。你常来${n.place}吗？`] } },
    { speaker: "A", action: "nod", pool: { calm: [(n) => `不算常来。今天是特意选的，因为这里说话不用大声。`, (n) => `我喜欢这里的节奏。你可以只讲想讲的部分。`], humor: [(n) => `我选这里是因为跑掉的话，门口还有甜点可以追。`], shy: [(n) => `我不太会找话题，但我想听你说。`], literary: [(n) => `${n.detail}。这种光线里，人会把真话放轻一点。`] } },
    { speaker: "B", pool: { calm: [(n) => `那就慢慢说。你让人愿意把一句讲完。`, (n) => `我可以先从今天的路讲起，不讲太重的。`] } },
    { speaker: "A", pool: { calm: [(n) => `那就从轻的开始。你进门前，最后看见的是什么？`, (n) => `我想认识今天的你，不必一次讲完所有来路。`] } },
    { speaker: "B", action: "nod", pool: { calm: [(n) => `最后看见的是这盏灯。能坐在这里，我觉得值得。`, (n) => `我看见你先抬了抬头。那一下让我觉得可以过来。`] } },
  ],
  flirt: [
    { speaker: "A", action: "wave", pool: { calm: [(n) => `${n.b}，我是${n.a}。见到你，我把准备好的从容弄丢了。`, hello], humor: [(n) => `你好，我是${n.a}。我本来要很酷，结果先对你笑了。`], literary: [helloLiterary], shy: [(n) => `你好，我是${n.a}。我看着你，忽然不知道手往哪放。`], bright: [(n) => `${n.b}，我是${n.a}。今天的光都站在你那边。`], tsun: [(n) => `……${n.b}。我是${n.a}。你来得这么准，我才没有在等。`] } },
    { speaker: "B", action: "blush", pool: { calm: [(n) => `我是${n.a}。你这样看我，我会先不好意思。`, (n) => `${n.b}，我是${n.a}。心跳有点吵，你就当没听见。`], humor: [(n) => `我是${n.a}。再夸我，我的耳朵要先投降。`], shy: [(n) => `我是${n.a}。……你说得太直了，我脸会热。`], bright: [(n) => `我是${n.a}。你这一句，我可以记很久。`], tsun: [(n) => `我是${n.a}。谁脸红了？是灯光，不是我。`] } },
    { speaker: "A", pool: { calm: [(n) => `${n.detail}。不过我现在比较想看你。`, (n) => `我们可以先不谈太远的以后，先把这杯喝完。`] } },
    { speaker: "B", action: "sip", pool: { calm: [(n) => `那先碰一下这杯${n.drink}。你靠得刚刚好。`, (n) => `我喝一小口。你要是再笑，我就把杯子举起挡住。`] } },
    { speaker: "A", action: "lean", pool: { calm: [(n) => `我靠近一点，只为了听清你。`, (n) => `这样的距离，像一句还没说完的话。`], literary: [(n) => `再近一点，连烛火或晚风都会替我们保密。`], shy: [(n) => `我可以再近一点吗？你点头我就过去。`] } },
    { speaker: "B", action: "blush", pool: { calm: [(n) => `可以。你的声音比刚才更软。`, (n) => `你这样看我，我会把想说的话弄乱。`] } },
    { speaker: "A", pool: { calm: [(n) => `乱也没关系。我喜欢你认真找词的样子。`, (n) => `今天的喜欢很轻，轻到可以放在桌面上。`] } },
    { speaker: "B", action: "heart", pool: { calm: [(n) => `那我也放一点在这里。${n.b}，我喜欢这见面。`, (n) => `给你一朵很小的喜欢。先别说破，让它自己亮。`], humor: [(n) => `比心我会，深情台词我还在学。先把这个给你。`] } },
  ],
  reunion: [
    { speaker: "A", action: "wave", pool: { calm: [(n) => `${n.b}，好久不见。我是说，真的好久不见。`, (n) => `${n.b}！我还是${n.a}。你这几年，脸还是这么好认。`], humor: [(n) => `喂，${n.b}。我差点从你新发型旁边走过去，还好你先笑了。`], literary: [(n) => `${n.b}，时间绕了一圈，还是把我们放到${n.place}。`], shy: [(n) => `${n.b}……我在门口站了一下才进来。怕你变了，又怕你没变。`], bright: [(n) => `${n.b}！好久不见还是想大声叫你。我是${n.a}，你当然知道。`], tsun: [(n) => `哟，${n.b}。我只是路过${n.place}，才不是专门来看你。`] } },
    { speaker: "B", action: "nod", pool: { calm: [(n) => `${n.b}，你还是一坐下就先看四周。这个习惯没变。`, (n) => `我是${n.a}，虽然你闭着眼也该认得出。坐，慢慢说。`], humor: [(n) => `你这句好久不见，练习过吧？不过我买账。`] } },
    { speaker: "A", pool: { calm: [(n) => `${n.detail}。我们上次分别，好像还是秋天。`, (n) => `近况可以挑着讲。我想听你愿意给老朋友的那一版。`] } },
    { speaker: "B", action: "sip", pool: { calm: [(n) => `那就先用${n.drink}垫一下。我过得不轰烈，但算稳。`, (n) => `工作还在，朋友少了几个，想你的时候倒是不少。`] } },
    { speaker: "A", action: "nod", pool: { calm: [(n) => `稳就好。我偶尔会把你的口头禅拿来用，用完才发现。`, (n) => `有些话当时没说完。今天不逼你补，只是想让你知道我还在。`] } },
    { speaker: "B", pool: { calm: [(n) => `你还在，这件事本身就让这张椅子变软了。`, (n) => `那我讲一件小事：上周下雨，我还是走到了我们以前等车的地方。`] } },
    { speaker: "A", pool: { calm: [(n) => `那地方还在就好。人和地方，我都想再认一遍。`, (n) => `你讲的时候，我才发觉自己笑得很松。`] } },
    { speaker: "B", action: "nod", pool: { calm: [(n) => `那就再认一遍。从这杯${n.drink}开始，也不算晚。`, (n) => `老友重逢不用表演。你坐在这儿，我就已经很高兴。`] } },
  ],
  anniversary: [
    { speaker: "A", action: "wave", pool: { calm: [(n) => `${n.b}，周年快乐。谢谢你还愿意跟我坐到一起。`, (n) => `又一年了，${n.b}。我准备了很多句，最后只想先看你。`], humor: [(n) => `周年快乐。我差点把日子记成明天，还好心里先响了。`], literary: [(n) => `${n.b}，这一年像一封写给我们俩的长信。今天只读最暖的那页。`], shy: [(n) => `${n.b}，周年快乐。我有点激动，句子都变短了。`], bright: [(n) => `${n.b}！周年快乐！今天的你，值得整间屋子的灯。`], tsun: [(n) => `周年快乐啦。礼物我藏得很好，你先别找，先看我。`] } },
    { speaker: "B", action: "heart", pool: { calm: [(n) => `${n.b}，我也是。能被你这样记得，我很安定。`, (n) => `这一年谢谢你。那些普通的晚上，因为你变得可贵。`] } },
    { speaker: "A", pool: { calm: [(n) => `${n.detail}。我想把今天过得刚刚好，不吵，也不赶。`, (n) => `我们不用把所有成绩摊开。我更想谢谢你还在我身边。`] } },
    { speaker: "B", action: "sip", pool: { calm: [(n) => `那就先为这个“还在”碰一杯${n.drink}。`, (n) => `我记得你喜欢把重要的话放在喝完第一口之后。`] } },
    { speaker: "A", action: "lean", pool: { calm: [(n) => `第一口之后的话是：我仍然选择你。`, (n) => `靠近一点。纪念日可以很安静，只要你在。`] } },
    { speaker: "B", action: "blush", pool: { calm: [(n) => `我也选择你。这句话我愿意每年说一次。`, (n) => `你一认真，我就想把你的手握住。`] } },
    { speaker: "A", pool: { calm: [(n) => `那就握住。剩下的一年，我们继续把日子过成可以回头看的样子。`, (n) => `以后的纪念日，我还想和你挑一间这样的地方。`] } },
    { speaker: "B", action: "heart", pool: { calm: [(n) => `约好了。${n.b}，这一杯，和这一年，都给你。`, (n) => `送你今天的喜欢。它不新，但很深。`] } },
  ],
};

const DEEP: Beat[] = [
  { speaker: "A", action: "nod", pool: { calm: [(n) => `想问你一件轻的：你最近反复想起的味道是什么？`, (n) => `如果只能带我去一个你熟悉的地方，你会选哪一条路？`], shy: [(n) => `我可以问一个很小的问题吗？你放松的时候会做什么？`], humor: [(n) => `严肃话题暂停。你站哪一边：甜的，还是咸的？`] } },
  { speaker: "B", pool: { calm: [(n) => `是热汤，还有下雨天的窗户。你呢，${n.b}？`, (n) => `我会选一条不用赶路的街。你可以走得很慢。`], literary: [(n) => `是傍晚的面包香。它让我觉得一天可以被原谅。`], bright: [(n) => `是柠檬，还有你刚才笑出来的那一下。`] } },
  { speaker: "A", pool: { calm: [(n) => `我是雨停以后的地面。干净，还有一点亮。`, (n) => `我想带你去一个不需要表现的地方，只要坐着。`] } },
  { speaker: "B", action: "sip", pool: { calm: [(n) => `那我们就把今天当成预演。这口${n.drink}算门票。`, (n) => `我喜欢你这样说话。不急着证明什么。`] } },
  { speaker: "A", pool: { calm: [(n) => `${n.detail}。我忽然觉得，认识一个人可以是这么温柔的事。`, (n) => `你有没有一个习惯，是只愿意给在乎的人看的？`] } },
  { speaker: "B", action: "nod", pool: { calm: [(n) => `有。我会在分别前确认对方到家。现在我也想确认你。`, (n) => `有。我会把好听的句子先留给你，不发到别处。`], tsun: [(n) => `才没有特别的习惯。顶多……会把你的杯子转到把手朝你。`] } },
];

const CLOSE: Beat[] = [
  { speaker: "A", action: "sip", pool: { calm: [(n) => `时间还早，但我想先为今天碰一下${n.drink}。`, (n) => `不管等一下谁先起身，这杯先敬你。`] } },
  { speaker: "B", action: "nod", pool: { calm: [(n) => `敬你，${n.b}。谢谢你把我约到${n.place}。`, (n) => `我也敬你。今天的话，我会带回去想一想。`], bright: [(n) => `干杯！今天值得被记住，尤其是你。`] } },
  { speaker: "A", action: "lean", pool: { calm: [(n) => `如果还有下一次，我想换一条路，仍然和你走。`, (n) => `我们可以约得再具体一点。你哪天晚上比较像自己？`] } },
  { speaker: "B", pool: { calm: [(n) => `下周也可以。你来选地方，我负责准时出现。`, (n) => `我想再听你讲一次今天这种声音。`] } },
  { speaker: "A", action: "heart", pool: { calm: [(n) => `那就说定一个“再见面”。这一朵很小的喜欢，先给你。`, (n) => `我把今天收成一句：遇见你，是好的。`] } },
  { speaker: "B", action: "heart", pool: { calm: [(n) => `收下了。${n.b}，路上小心，到了跟我说一声。`, (n) => `我也给你一句：今天的灯，我会记得是和你一起看的。`], shy: [(n) => `我……也会想你。先说到这里，就已经很多了。`], tsun: [(n) => `知道了，会跟你说的。你别笑得那么得意。`] } },
];

function phaseBeats(chapter: number, vibe: VibeId): Beat[] {
  const phase = chapter % 3;
  if (phase === 0) return OPEN[vibe];
  if (phase === 1) return DEEP;
  return CLOSE;
}

export function generateScript(req: ScriptRequest): ScriptLine[] {
  const chapter = Math.max(0, Math.min(8, req.chapter | 0));
  const rng = mulberry32((req.seed ^ Math.imul(chapter + 1, 977)) >>> 0);
  const detail = pick(rng, DETAILS[req.venue]);
  const voiceA = voiceOf(req.tagsA);
  const voiceB = voiceOf(req.tagsB);
  return phaseBeats(chapter, req.vibe).map((beat) => ({
    speaker: beat.speaker,
    action: beat.action,
    text: say(rng, beat.speaker === "A" ? voiceA : voiceB, beat.pool, namesFor(beat.speaker, req, detail)),
  }));
}
