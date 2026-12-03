export type SnapshotPolicy = {
  retentionDays: number;
  dailyLimit: number;
  totalLimit: number;
};

export function snapshotInstant(name: string) {
  const match = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z(?:\.sqlite)?$/.exec(name);
  if (!match) {
    return null;
  }
  const time = Date.parse(`${match[1]}-${match[2]}-${match[3]}T${match[4]}:${match[5]}:${match[6]}Z`);
  return Number.isNaN(time) ? null : time;
}

export function chooseSnapshots<T extends { key: string }>(items: T[], policy: SnapshotPolicy, now: number) {
  const dated = items.flatMap((item) => {
    const time = snapshotInstant(item.key.split("/").pop() ?? "");
    return time === null ? [] : [{ item, time }];
  });
  const cutoff = now - policy.retentionDays * 24 * 60 * 60 * 1000;
  const fresh = dated.filter((entry) => entry.time >= cutoff);
  const drop = dated.filter((entry) => entry.time < cutoff).map((entry) => entry.item);
  const byDay = new Map<string, typeof fresh>();
  for (const entry of fresh) {
    const day = new Date(entry.time).toISOString().slice(0, 10);
    const group = byDay.get(day) ?? [];
    group.push(entry);
    byDay.set(day, group);
  }
  const kept: typeof fresh = [];
  for (const group of byDay.values()) {
    group.sort((left, right) => right.time - left.time);
    kept.push(...group.slice(0, policy.dailyLimit));
    drop.push(...group.slice(policy.dailyLimit).map((entry) => entry.item));
  }
  kept.sort((left, right) => right.time - left.time);
  drop.push(...kept.slice(policy.totalLimit).map((entry) => entry.item));
  return { keep: kept.slice(0, policy.totalLimit).map((entry) => entry.item), drop };
}
