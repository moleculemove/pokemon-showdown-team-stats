/**
 * 「派生统计缓存」的命名契约 —— 全项目只有这一个地方拼 key，别在别处手写。
 *
 * computed 分区里每条记录的 key 形如：
 *   ds3::<清单 id>::<清单 updatedAt>::<玩家名 key1+key2>
 *
 * 为什么 key 里要带版本号：统计口径（analyze.ts）或 Dataset 结构一变，旧派生数据
 * 就会和新代码算出不同结果，而两者在存储里长得一样。**改 analyze.ts 的输出结构或
 * 统计口径时，必须同时改 COMPUTED_PREFIX**，否则用户会看到「数字悄悄不对」。
 *
 *   ds2 → ds3：统计从「整份清单一组」改成「按分级各一组」（Dataset.tiers）
 *   ds3 → ds4：队伍不再按种类名重排，gen1~4 改为按首发区分队伍
 */
export const COMPUTED_PREFIX = 'ds4'

/** 一份清单 + 一组目标玩家 → 唯一 key；清单内容或目标玩家一变，旧 key 自然失效 */
export function computedKey(fileId: string, updatedAt: number, playerKeys: string[]): string {
  return `${COMPUTED_PREFIX}::${fileId}::${updatedAt}::${playerKeys.join('+')}`
}

/**
 * 某份清单的全部派生缓存前缀。
 * 目前只在 clearHistoryCache（历史清单的「清除缓存」）里用作 delByPrefix 的范围；
 * 移除清单本身（files.remove）不回收 computed，缓存会留到「全部清除」。
 */
export function filePrefix(fileId: string): string {
  return `${COMPUTED_PREFIX}::${fileId}::`
}
