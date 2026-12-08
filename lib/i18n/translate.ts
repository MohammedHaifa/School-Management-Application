type MessageTree = { [key: string]: string | MessageTree }

export function getMessage(tree: unknown, key: string): string | undefined {
  if (!tree || !key) return undefined
  const parts = key.split(".")
  let current: unknown = tree
  for (const part of parts) {
    if (!current || typeof current !== "object") return undefined
    current = (current as MessageTree)[part]
  }
  return typeof current === "string" ? current : undefined
}

export function interpolate(
  template: string,
  values?: Record<string, string | number>,
): string {
  if (!values) return template
  return template.replace(/\{(\w+)\}/g, (_, token: string) =>
    values[token] == null ? `{${token}}` : String(values[token]),
  )
}
