// packages/core/utils/loadResources.ts
export async function loadHTML(url: string): Promise<string> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTML fetch failed: ${res.statusText}`);
  console.log(`✅ HTML fetched from ${url}`);
  return await res.text();
}

export async function loadCSS(url: string): Promise<string> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`CSS fetch failed: ${res.statusText}`);
  console.log(`✅ CSS fetched from ${url}`);
  return await res.text();
}
