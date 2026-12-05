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
];
