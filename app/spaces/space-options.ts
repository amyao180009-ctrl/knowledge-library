export const rooms = [
  { id: "focus", name: "静音自习区", use: "适合阅读、刷题和独立复习", detail: "独立桌位配桌灯与电源，适合专注完成一段不被打扰的学习任务。", features: ["独立桌位", "可调桌灯", "桌边电源"] },
  { id: "group", name: "小组协作区", use: "适合结对练习和小组讨论", detail: "围桌讨论，随手把流程和问题画在白板上，也能接入共享屏幕。", features: ["协作桌", "移动白板", "共享屏幕"] },
  { id: "call", name: "线上通话间", use: "适合远程学习、面试和口语练习", detail: "用单人隔音空间上课或练习表达，减少通话声音对其他学习者的干扰。", features: ["独立空间", "柔和照明", "桌边电源"] },
] as const;

export const plans = [
  { id: "day", name: "单次体验", period: "1 次到访", description: "想先试一次，或偶尔需要一个安静的座位。", features: ["静音区桌位", "基础设施使用", "任选体验时段"] },
  { id: "focus", name: "个人月度", period: "按月使用", description: "适合想固定安排学习、备考或深度工作的个人。", features: ["静音区桌位", "通话间预约", "常用时段优先选择"] },
  { id: "team", name: "小组月度", period: "按月使用", description: "适合读书会、结对练习或需要协作的小团队。", features: ["小组协作桌", "白板与共享屏幕", "小组时段预约"] },
] as const;
