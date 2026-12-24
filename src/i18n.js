// Every user-visible string lives here. EN mode must never fall back to Chinese.
export const DICT = {
zh: {
 title:'掀雾一杆', brandSub:'四座名场 · 盲打沙盘', langBtn:'EN', langAria:'切换到英文', sound:'声音开关', about:'关于与数据来源', back:'抽屉', backAria:'返回模型盒',
 boxTitle:'世界模型盒', boxSub:'四座名场 · 雾罩之下，盲打揭晓', boxHint:'点一格沙盘，拔出球洞', progress:'已盖印 {n}/4', exportCard:'导出藏品记分卡',
 yd:'码', par:'Par {p}', si:'差点序号 {n}', hole:'第 {n} 洞', localTime:'当地 {t}',
 c_sawgrass:'TPC 索格拉斯 · 体育场', s_sawgrass:'索格拉斯', n_sawgrass:'岛形果岭',
 c_pebble:'圆石滩高尔夫球场', s_pebble:'圆石滩', n_pebble:'海岬短洞',
 c_hirono:'广野高尔夫俱乐部', s_hirono:'广野', n_hirono:'日式庭园长洞',
 c_standrews:'圣安德鲁斯老球场', s_standrews:'圣安德鲁斯', n_standrews:'公路洞',
 safe:'稳攻', layup:'过渡', attack:'强攻', safeHint:'散布收窄', layupHint:'留位过渡', attackHint:'更远更险',
 classic:'经典 6 杆', standard:'标准 14 杆', bagAria:'切换球包', rec:'荐', putter:'推杆',
 swing:'轻点挥杆 · 停在金色甜区', putt:'轻点推击 · 停在金色力度', flying:'球在飞行…', toPin:'距洞 {d} 码', stroke:'第 {n} 杆', aimHint:'拖动旋转 · 轻点沙盘改瞄准',
 wind:'风 {s} mph · {d}', w_tail:'顺风', w_head:'逆风', w_lr:'侧风 左→右', w_rl:'侧风 右→左', sim:'模拟',
 lie_tee:'发球台', lie_fairway:'球道', lie_rough:'长草', lie_bunker:'沙坑', lie_water:'水障碍', lie_green:'果岭', lie_path:'道路', lie_wood:'树林', lie_building:'建筑旁', lie_holed:'进洞！',
 res:'{club} · {d} 码 → {lie}', penalty:'罚 1 杆，在落水点后方抛球', ace:'一杆进洞！', breakL:'果岭偏左曲', breakR:'果岭偏右曲', breakS:'直线推', puttMiss:'擦洞而过，还差 {d} 尺', pickup:'已达上限杆数，捡球记分',
 aerial:'真实球洞航拍 →',
 sealTitle:'蜡印已盖', strokes:'{n} 杆', iq:'球商评分', summary:'本洞小结', sumLine:'开球策略：{st} · 模拟风 {w} mph · 甜区命中 {t}% · 罚杆 {p}', returnBox:'盖印回盒', replay:'重打本洞',
 r_m3:'信天翁', r_m2:'老鹰', r_m1:'小鸟', r_0:'标准杆', r_1:'柏忌', r_2:'双柏忌', r_3:'爆洞',
 aboutTitle:'关于这只模型盒', aboutData:'数据来源', aboutGC:'球场元数据（Par、码数、差点序号、发球台、坐标、时区）：', aboutOSM:'球洞矢量轮廓：© OpenStreetMap contributors（ODbL），一次性烘焙后离线使用。',
 aboutSim:'哪些是模型工艺与模拟：沙坑深度、果岭微台地、地形起伏、海崖高度、树木与树高、风、球位、落点散布和推杆线均为风格化处理或游戏模拟，并非 LiDAR 实测坡度，也不代表官方球场资料。',
 aboutLen:'沙盘中线与 GolfCore 码数对照', aboutOsmCol:'OSM 中线', light:'模型光照', golden:'金色时刻', realtime:'当地实时', reset:'清空蜡印重新开始', resetDone:'已清空', close:'关闭',
 png_title:'藏品记分卡', png_sub:'盲打沙盘 · 四座名场', png_course:'球场', png_hole:'洞', png_score:'成绩', png_iq:'球商', png_total:'合计', png_km:'已巡游大圆航程 {k} km', png_sim:'风、球位与推杆为游戏模拟，非官方成绩', png_save:'下载 PNG', png_unplayed:'未开封', holesDone:'{n} / 4 洞',
 km:'{k} km', fogLabel:'雾 罩 盲 打', sealed:'未开封', flyTo:'下一站 {c} · 大圆航程 {k} km', ob:'出界，罚 1 杆重打', allDone:'四枚蜡印集齐', holed:'推杆进洞 · {n} 推', onGreen:'上果岭 · 距洞 {d} 尺', puttsN:'{n} 推', webglFail:'此设备无法启动 3D 沙盘（WebGL 不可用）', compassN:'北'
},
en: {
 title:'UNVEIL 18', brandSub:'Blind golf in miniature', langBtn:'ZH', langAria:'Switch to Chinese', sound:'Toggle sound', about:'About and data sources', back:'Box', backAria:'Return to the model box',
 boxTitle:'The World Model Box', boxSub:'Four famous holes, hidden under frost', boxHint:'Tap a diorama to lift it out', progress:'{n}/4 sealed', exportCard:'Export collector card',
 yd:'yd', par:'Par {p}', si:'SI {n}', hole:'Hole {n}', localTime:'{t} local',
 c_sawgrass:'TPC Sawgrass · Stadium', s_sawgrass:'Sawgrass', n_sawgrass:'Island Green',
 c_pebble:'Pebble Beach Golf Links', s_pebble:'Pebble Beach', n_pebble:'Headland Par 3',
 c_hirono:'Hirono Golf Club', s_hirono:'Hirono', n_hirono:'Garden Par 5',
 c_standrews:'St Andrews · Old Course', s_standrews:'St Andrews', n_standrews:'The Road Hole',
 safe:'Safe', layup:'Lay up', attack:'Attack', safeHint:'Tighter spread', layupHint:'Play position', attackHint:'Longer, riskier',
 classic:'Classic 6', standard:'Full 14', bagAria:'Switch club bag', rec:'★', putter:'Putter',
 swing:'Tap to swing on the gold', putt:'Tap to putt on the gold pace', flying:'Ball in flight…', toPin:'{d} yd to pin', stroke:'Shot {n}', aimHint:'Drag to orbit · tap the model to aim',
 wind:'Wind {s} mph · {d}', w_tail:'Tail', w_head:'Head', w_lr:'Cross L→R', w_rl:'Cross R→L', sim:'sim',
 lie_tee:'Tee', lie_fairway:'Fairway', lie_rough:'Rough', lie_bunker:'Bunker', lie_water:'Water hazard', lie_green:'Green', lie_path:'Road', lie_wood:'Trees', lie_building:'By the buildings', lie_holed:'Holed!',
 res:'{club} · {d} yd → {lie}', penalty:'One-stroke penalty, drop behind entry', ace:'Hole in one!', breakL:'Breaks left', breakR:'Breaks right', breakS:'Straight putt', puttMiss:'Lips by, {d} ft left', pickup:'Stroke limit reached, ball picked up',
 aerial:'Real Aerial →',
 sealTitle:'Sealed', strokes:'{n} strokes', iq:'Golf IQ', summary:'Hole summary', sumLine:'Tee strategy: {st} · sim wind {w} mph · sweet spot {t}% · penalties {p}', returnBox:'Seal and return', replay:'Replay hole',
 r_m3:'Albatross', r_m2:'Eagle', r_m1:'Birdie', r_0:'Par', r_1:'Bogey', r_2:'Double bogey', r_3:'Blow-up',
 aboutTitle:'About this model box', aboutData:'Data sources', aboutGC:'Course facts (par, yards, stroke index, tees, coordinates, time zone):', aboutOSM:'Hole vector outlines: © OpenStreetMap contributors (ODbL), baked once and used offline.',
 aboutSim:'Model craft and simulation: bunker depth, green terraces, undulation, cliff height, trees and their height, wind, lies, shot dispersion and putting lines are stylised or simulated. They are not LiDAR-surveyed slopes or official course information.',
 aboutLen:'Model centreline vs GolfCore yardage', aboutOsmCol:'OSM line', light:'Model lighting', golden:'Golden hour', realtime:'Local real time', reset:'Clear seals and start over', resetDone:'Cleared', close:'Close',
 png_title:'Collector Scorecard', png_sub:'Blind golf · four famous holes', png_course:'Course', png_hole:'Hole', png_score:'Score', png_iq:'IQ', png_total:'Total', png_km:'{k} km of great-circle travel', png_sim:'Wind, lies and putting are simulated; not an official score', png_save:'Download PNG', png_unplayed:'Unopened', holesDone:'{n} / 4 holes',
 km:'{k} km', fogLabel:'B L I N D', sealed:'Unopened', flyTo:'Next: {c} · {k} km great circle', ob:'Out of bounds, one-stroke penalty, replay', allDone:'All four seals collected', holed:'Holed · {n}-putt', onGreen:'On the green · {d} ft to cup', puttsN:'{n}-putt', webglFail:'3D diorama unavailable on this device (no WebGL)', compassN:'N'
}};
export let lang = 'zh';
export function setLang(l){ lang = DICT[l] ? l : 'zh'; }
export function t(key, vars){ let s = DICT[lang][key] ?? DICT.en[key] ?? key; if (vars) for (const k in vars) s = s.replaceAll('{'+k+'}', vars[k]); return s; }
