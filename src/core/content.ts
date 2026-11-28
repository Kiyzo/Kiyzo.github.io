export interface ContentEntry {
  [key: string]: string;
}

/** Minimal parser for the flat `key: value` lists used in content/*.yml. */
export function parseSimpleYaml(text: string): ContentEntry[] {
  const items: ContentEntry[] = [];
  let current: ContentEntry | null = null;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trimEnd();
    if (!line.trim() || line.trim().startsWith('#')) continue;
    if (line.startsWith('- ')) {
      current = {};
      items.push(current);
      const pair = line.slice(2);
      const index = pair.indexOf(': ');
      if (index > 0) current[pair.slice(0, index)] = pair.slice(index + 2);
    } else if (current && /^\s+\S/.test(line)) {
      const pair = line.trim();
      const index = pair.indexOf(': ');
      if (index > 0) current[pair.slice(0, index)] = pair.slice(index + 2);
    }
  }
  return items;
}
