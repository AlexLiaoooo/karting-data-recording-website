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
];
