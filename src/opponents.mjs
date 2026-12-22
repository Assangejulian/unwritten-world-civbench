// Only these checked-in sources may resolve outside players/. The client selects by file name.
const entries = [
  ['Standalone/Typhon/CLAUDE_FABLE52_TYPHON.cpp', '提丰', 'Claude Fable 5.2', '边境集结、分段攻城'],
  ['Standalone/Leviathan/devin_leviathan.cpp', '利维坦', 'Claude Opus 5.5', '评估城址、规划扩张'],
  ['Standalone/NeonSovereign/gemini_neon_sovereign.cpp', '霓虹霸主', 'Gemini 4 Neon', '抢占城址、集火目标'],
  ['SDK/Apocalypse/09_apocalypse.cpp', '天启', 'Muse Wonder', '切换胜利路线、阻击领先者'],
  ['SDK/Dominion/GROK_XHIGH_DOMINION.cpp', '统御', 'Grok 4.7', '和平扩张、转向航天'],
  ['SDK/Eclipse/GPT63_ASTRA_ECLIPSE.cpp', '日蚀', 'GPT-6.3 Astra', '航天竞赛、战前评估'],
  ['SDK/Nemesis/DEEPSEEK_V41_NEMESIS.cpp', '涅墨西斯', 'DeepSeek V4.1 Flash', '独立决策、动态应变'],
  ['SDK/Overmind/KIMI_OVERMIND.cpp', '终局执政官', 'Kimi K3.1 Pro', '积累产能、协同攻城']
];
export const challenges = entries.map(([source, name, author, style], portrait) => ({
  source: 'AI_BOT_CPP/ByBot/' + source,
  file: source.split('/').at(-1), name, author, style, portrait
}));
export const tiers = ['academy.cpp', 'strategist.cpp'];
export const extraDrivers = [...tiers, ...challenges.map(entry => entry.file)];
export const sourcePath = file => challenges.find(entry => entry.file === file)?.source ?? 'players/' + file;
