type Level = "info" | "error";

type Fields = Record<string, string | number | boolean | null>;

export function log(level: Level, event: string, fields?: Fields) {
  const line = JSON.stringify({
    level,
    event,
    time: new Date().toISOString(),
    ...fields,
  });

  if (level === "error") {
    console.error(line);
    return;
  }

  console.log(line);
}
