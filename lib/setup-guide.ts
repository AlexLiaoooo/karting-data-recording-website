export type GuideText = { en: string; zh: string };
export const guideText = (en: string, zh: string): GuideText => ({ en, zh });

export const setupSources = {
  crg: {
    title: guideText("CRG chassis tuning manual · front width and troubleshooting", "CRG 底盘调校手册 · 前轮距与故障排查"),
    url: "https://nhka.net/wp-content/uploads/2018/02/crg-setup-guide.pdf#page=11",
  },
  comet: {
    title: guideText("Comet Kart Sales · caster and camber", "Comet Kart Sales · 主销后倾角与外倾角"),
    url: "https://cometkartsales.com/blogs/news/understanding-caster-and-camber",
  },
  crgTroubleshooting: {
    title: guideText("CRG chassis tuning manual · troubleshooting", "CRG 底盘调校手册 · 操控排查"),
    url: "https://nhka.net/wp-content/uploads/2018/02/crg-setup-guide.pdf#page=27",
  },
  rearTrack: {
    title: guideText("TKART · rear track width test", "TKART · 后轮距赛道测试"),
    url: "https://tkart.it/en/magazine/track-test-tech/variations-kart-rear-track-width",
  },
  frontTrack: {
    title: guideText("TKART · front track width test", "TKART · 前轮距赛道测试"),
    url: "https://tkart.it/en/magazine/track-test-tech/front-track-width",
  },
  birel: {
    title: guideText("Birel ART · OK chassis setup sheet", "Birel ART · OK 底盘设定表"),
    url: "https://www.birelart.com/public/karts/modelli/pdf/2/setup%20kart%20OK.pdf",
  },
  mgSlick: {
    title: guideText("MG Tires · SM2 slick specifications", "MG Tires · SM2 光头胎规格"),
    url: "https://mgtires.com/en/pneus-de-kart/sm2",
  },
  mgWet: {
    title: guideText("MG Tires · SW2 rain tyre specifications", "MG Tires · SW2 雨胎规格"),
    url: "https://mgtires.com/en/pneus-de-kart/sw2",
  },
} satisfies Record<string, { title: GuideText; url: string }>;

type SourceKey = keyof typeof setupSources;

export type SetupTopic = {
  id: string;
  title: GuideText;
  feels: GuideText;
  check: GuideText;
  try: GuideText;
  compare: GuideText;
  sources: readonly SourceKey[];
};

export type SetupGroup = { id: string; title: GuideText; topics: SetupTopic[] };

export const setupGroups: SetupGroup[] = [
  {
    id: "entry",
    title: guideText("Corner entry", "入弯"),
    topics: [
      {
        id: "entry-push",
        title: guideText("Front pushes wide on turn-in", "转向初段车头推向外侧"),
        feels: guideText("The kart turns less than you ask and needs extra steering before the apex.", "车辆转向不足，到达弯心前需要继续加大方向。"),
        check: guideText("Repeat at a similar entry speed and brake release on warmed tyres. Check front pressures and alignment against your baseline.", "轮胎进入工作状态后，以相近的入弯速度和松刹车时机复测，并检查前胎压力和定位是否符合基准。"),
        try: guideText("If the rear stays settled, test a small, equal increase in front track on both sides within your chassis limits. On the CRG setup described in the manual, this adds initial response.", "如果车尾稳定，可在底盘允许范围内小幅、对称加宽前轮距。CRG 手册指出，在其所述底盘设定下，这会提升初段转向响应。"),
        compare: guideText("Look for less steering to hit the same apex. Revert if the rear starts stepping out or the kart hops.", "比较到达同一弯心所需的方向角是否减小。如果车尾开始外滑或车辆跳动，恢复原设定。"),
        sources: ["crg"],
      },
      {
        id: "entry-loose",
        title: guideText("Rear steps out as you turn", "刚转向时车尾外滑"),
        feels: guideText("The kart rotates faster than you ask before the apex and you need to unwind or countersteer.", "到达弯心前，车身旋转超出预期，需要回方向或反打。"),
        check: guideText("Note whether it starts under braking or after brake release. Check the kart and repeat with a smoother, consistent release.", "先记录现象是在刹车中还是松刹车后发生。检查车辆，并以更平顺、一致的松刹车动作复测。"),
        try: guideText("If the front feels too sharp after brake release, test a small, equal reduction in front track within your chassis limits. Leave caster alone for this run.", "如果松刹车后车头响应过于敏锐，可在底盘允许范围内小幅、对称收窄前轮距。这一趟保持主销后倾角不变。"),
        compare: guideText("Check whether fewer corrections are needed and whether the front still reaches the apex without pushing.", "观察修正方向的次数是否减少，以及车头能否在不推头的情况下到达弯心。"),
        sources: ["crg", "comet"],
      },
    ],
  },
  {
    id: "middle",
    title: guideText("Mid-corner", "弯中"),
    topics: [
      {
        id: "middle-binds",
        title: guideText("Kart binds or pushes at the apex", "弯心发紧或推头"),
        feels: guideText("Turn-in feels acceptable, then the kart drags or runs wide at steady steering. On a solid rear axle, both rear tyres staying heavily loaded can resist rotation.", "初段转向正常，但方向保持稳定时，车辆在弯心发紧、掉速或推向外侧。整体式后轴的两条后胎如果一直承受较大载荷，车辆就更难转过弯。"),
        check: guideText("Check whether speed drops while the rear feels stuck, or the front simply slides. Compare a clean lap off the kerbs with similar entry speed.", "区分车尾发紧并掉速，还是前胎单纯外滑。以相近的入弯速度跑一圈干净的路线，避开路肩后对比。"),
        try: guideText("If the kart stays flat and the inside rear appears slow to unload, discuss a small increase in caster within the chassis guide. Use the manufacturer’s alignment procedure after changing caster.", "如果车辆在弯中偏平、内侧后轮卸载较慢，可与技师讨论在底盘指引范围内略增主销后倾角。改动后按厂商步骤重新检查定位。"),
        compare: guideText("Look for freer rotation and less speed loss at the same apex. Check for heavier steering or a loose rear on entry.", "观察同一弯心是否更容易转过弯、掉速是否减少，同时留意方向是否变重或入弯车尾变松。"),
        sources: ["comet", "crgTroubleshooting"],
      },
      {
        id: "middle-hop",
        title: guideText("Rear hops in a loaded corner", "弯中受力时车尾连续跳动"),
        feels: guideText("The rear bounces repeatedly in a sustained turn, especially as grip builds.", "在持续转向的弯道中，车尾反复跳动，赛道抓地力上升后尤其明显。"),
        check: guideText("Distinguish repeated rear hopping from a single bump or kerb strike. Have a mechanic check the kart after contact or if the vibration is new or severe.", "区分车尾反复跳动与单次颠簸或压路肩。若发生过碰撞，或振动突然出现、程度严重，先由技师检查车辆。"),
        try: guideText("If hopping repeats on a smooth line, check whether your chassis guide recommends more rear track for this condition. The CRG manual suggests testing a wider rear track within the allowed range.", "如果在平顺路线仍反复跳动，先确认对应底盘是否建议在此条件下加宽后轮距。CRG 手册建议在允许范围内测试稍宽的后轮距。"),
        compare: guideText("Compare how often the kart hops and how easily it rotates. Check whether exit traction changes.", "比较跳动次数和车辆转过弯的难易程度，并留意出弯牵引力的变化。"),
        sources: ["crgTroubleshooting", "rearTrack"],
      },
    ],
  },
  {
    id: "exit",
    title: guideText("Corner exit", "出弯"),
    topics: [
      {
        id: "exit-slide",
        title: guideText("Rear slides when power comes in", "加油时车尾外滑"),
        feels: guideText("The kart reaches the apex, then the rear steps out as you apply throttle.", "车辆能到达弯心，但开始加油时车尾向外滑。"),
        check: guideText("Check the rear tyres and their hot pressures. Repeat with a progressive throttle pick-up at the same point, as you unwind the steering.", "检查后胎状态和热胎压力，并在同一位置随着回方向逐步加油，观察现象是否重复。"),
        try: guideText("If the rear still slides and your chassis guide supports it, try a small, equal reduction in rear track. The CRG troubleshooting guide lists this for a loose exit. Stay within permitted width and hub fitment.", "如果车尾仍滑，且对应底盘指引允许，可小幅、对称收窄后轮距。CRG 排查指南将此列为出弯车尾过松的一种测试。遵守轮距限制及轮毂安装要求。"),
        compare: guideText("Look for cleaner throttle pick-up and better exit speed. Revert if the kart binds or hops in the middle of the corner.", "观察加油是否更顺、出弯速度是否提高。如果弯中发紧或跳动，恢复原设定。"),
        sources: ["crgTroubleshooting", "rearTrack"],
      },
      {
        id: "exit-push",
        title: guideText("Kart runs wide on throttle", "加油时车头向外推"),
        feels: guideText("The kart holds the apex, then drifts wide and needs more steering on exit. The rear may feel planted or drag.", "车辆能保持弯心路线，但加油出弯时向外推，需要加大方向，车尾可能感觉发紧或拖滞。"),
        check: guideText("Repeat with a later, smoother throttle pick-up. Note whether the kart first starts to push at the apex or only when you accelerate.", "稍晚、平顺地加油再复测，并记录推头从弯心就开始，还是仅在加速时出现。"),
        try: guideText("If the change began after a front track adjustment, return to the documented baseline first. If it persists, ask your chassis technician whether a shorter approved rear hub is an appropriate single test for exit bind.", "如果收尾问题出现在前轮距改动之后，先恢复已记录的基准设定。如果问题持续，可请底盘技师确认是否适合单独测试合规的较短后轮毂，以改善出弯发紧。"),
        compare: guideText("Look for earlier steering unwind and a cleaner exit. Compare entry and mid-corner balance before keeping the change.", "观察是否可以更早回方向、出弯是否更顺。保留改动前也要比较入弯与弯中平衡。"),
        sources: ["crgTroubleshooting", "frontTrack"],
      },
    ],
  },
  {
    id: "conditions",
    title: guideText("Track and tyre conditions", "赛道与轮胎条件"),
    topics: [
      {
        id: "cold-low-grip",
        title: guideText("Grip is low in the opening laps", "开场几圈抓地力低"),
        feels: guideText("Grip builds as the Run goes on, or the whole kart feels slippery on a cold or green track.", "抓地力随圈数改善，或在低温、未铺胶的赛道上整车都偏滑。"),
        check: guideText("Log cold and hot pressure for each tyre and when the grip arrives. Check compound, wear and track temperature before changing the chassis.", "记录每条轮胎的冷胎与热胎压力，以及抓地力何时出现。改底盘前先核对配方、磨耗和赛道温度。"),
        try: guideText("If hot readings consistently miss your tyre maker’s working range, adjust the cold starting pressure a little toward reaching that range on the next Run. Use readings taken at the same point after each Run.", "如果热胎读数持续偏离厂商建议的工作范围，可小幅调整下一次 Run 的冷胎起始压力，使热胎压力更接近该范围。每趟结束后在相同的时间点测量。"),
        compare: guideText("Compare how quickly grip arrives and whether it lasts through the Run. Recheck the hot readings before trying a chassis change.", "比较抓地力出现的速度以及能否维持到 Run 结束。尝试底盘改动前再核对热胎压力。"),
        sources: ["mgSlick", "birel"],
      },
      {
        id: "grip-fades",
        title: guideText("Grip fades late in the Run", "抓地力在 Run 后段下降"),
        feels: guideText("The kart feels good early, then starts sliding or needs more steering on comparable laps.", "前段操控良好，但后段在可比较的圈中开始滑动，或需要更大的方向角。"),
        check: guideText("Compare late laps with similar traffic and driving inputs. Inspect the tyres and measure hot pressure immediately after returning. Note how many laps the current set has done.", "比较交通情况和驾驶动作相近的后段圈。回维修区后立即检查轮胎、测量热胎压力，并记下当前这套胎的累计圈数。"),
        try: guideText("If hot pressure repeatedly ends above your compound’s recommended range, test a slightly lower cold starting pressure within the tyre maker’s guidance. If pressure is in range, inspect wear and review the late-run feedback before changing anything.", "若热胎压力持续高于该配方的建议范围，可按厂商指引测试略低的冷胎起始压力。若压力已在范围内，先检查磨耗并复盘后段反馈，再决定是否改动。"),
        compare: guideText("Compare late-run grip and lap consistency at the same Run length. Check whether warm-up now takes longer.", "在相同的 Run 长度下比较后段抓地力和圈速一致性，并查看暖胎是否变慢。"),
        sources: ["mgSlick", "frontTrack"],
      },
      {
        id: "grip-builds",
        title: guideText("Rubbered-in track makes the kart feel tied down", "铺胶后车身发紧"),
        feels: guideText("Steering feels heavier, the kart drags or hopping appears as the track gains grip.", "随着赛道抓地力上升，方向变重、车辆发紧掉速，或开始跳动。"),
        check: guideText("Check for hot pressure drift and identify the phase where the symptom starts. Treat a sudden vibration as an inspection issue.", "查看热胎压力是否发生变化，并确定症状起始于哪个过弯阶段。突然出现的振动应先检查车辆。"),
        try: guideText("Start from the high-grip baseline for your chassis. Once settled there, use the mid-corner hopping or binding checks to choose one follow-up test.", "先采用对应底盘的高抓地基准设定。基准稳定后，根据弯中跳动或发紧的排查项选择一项后续测试。"),
        compare: guideText("Compare steering effort, minimum corner speed and whether the kart stays settled over several clean laps.", "在多个干净圈中比较转向力度、最低过弯速度及车辆稳定性。"),
        sources: ["birel", "comet"],
      },
      {
        id: "wet",
        title: guideText("Track turns wet or starts drying", "赛道转湿或开始变干"),
        feels: guideText("Available grip changes sharply across the lap, and a drying line may develop.", "一圈内不同路段的抓地力变化明显，赛道上可能逐渐形成干线。"),
        check: guideText("Check the event’s tyre rules and your exact rain tyre guidance. Record where the track is wet or drying and use a separate wet baseline.", "确认赛事轮胎规则及对应雨胎指引。记录哪些路段湿滑或正在变干，并使用单独的湿地基准。"),
        try: guideText("Use the chassis maker’s rain setup for your model before fine tuning. Birel ART’s OK sheet gives a rain baseline with a wider front and narrower rear than its dry base. Use the tyre maker’s pressure guidance for your compound.", "细调前先采用厂商针对该车型的雨地设定。Birel ART 的 OK 设定表中，雨地基准较干地基准前轮距更宽、后轮距更窄。胎压按你所用配方的厂商指引设定。"),
        compare: guideText("Compare confidence under braking, turn-in and traction only across laps with similar surface conditions. Mark tyre or surface changes in the Run notes.", "只在路面条件相近的圈之间比较制动信心、入弯和牵引力。轮胎或路面变化记入 Run 备注。"),
        sources: ["birel", "mgWet"],
      },
    ],
  },
  {
    id: "inspection",
    title: guideText("When to inspect the kart", "何时应先检查车辆"),
    topics: [
      {
        id: "one-direction",
        title: guideText("Handling is worse in one direction", "只在某一方向的弯道表现异常"),
        feels: guideText("The kart consistently behaves differently in comparable left and right turns.", "在相近的左弯和右弯中，车辆表现持续不同。"),
        check: guideText("Compare corners with similar speed and surface. Check left and right pressures, spacer positions and alignment against the baseline. Have a mechanic inspect for damage if the difference followed contact.", "先比较速度和路面相近的弯道。按基准设定核对左右胎压、垫片位置和定位。如果差异出现在碰撞后，由技师检查是否损坏。"),
        try: guideText("Correct any unintended mismatch to the documented baseline before testing a handling change.", "先将意外偏差恢复到已记录的基准，再考虑调校测试。"),
        compare: guideText("Compare left and right again once the kart has been checked and the tyres are warm.", "检查完成且轮胎进入工作状态后，再对比左右弯的表现。"),
        sources: ["crgTroubleshooting"],
      },
      {
        id: "braking",
        title: guideText("Kart becomes unstable under braking", "制动时车辆不稳定"),
        feels: guideText("The rear locks, the kart pulls, or braking response changes before turn-in.", "开始转向前出现后轮抱死、车辆跑偏，或制动响应改变。"),
        check: guideText("Bring the kart in. Have a mechanic check the brakes, steering and wheel security if braking is inconsistent, the pedal feels abnormal or the kart pulls.", "先回维修区。若制动表现不一致、踏板脚感异常或车辆跑偏，由技师检查制动、转向和车轮的紧固情况。"),
        try: guideText("Once the kart is cleared for use, repeat a consistent braking and release sequence from the established setup before adjusting the chassis.", "确认车辆可以安全使用后，先用既定设定复测，保持制动和松刹车动作一致，再考虑改底盘。"),
        compare: guideText("Record whether it happens in a straight line or only with steering applied. Share any recurring fault with the mechanic.", "记录现象发生在直线制动时，还是只在打方向时出现。若异常重现，反馈给技师。"),
        sources: ["crgTroubleshooting"],
      },
    ],
  },
];
