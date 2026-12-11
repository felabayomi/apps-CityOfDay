export type Destination = { name: string; country: string };

const states = new Set("Alabama|Alaska|Arizona|Arkansas|California|Colorado|Connecticut|Delaware|District of Columbia|Florida|Georgia|Hawaii|Idaho|Illinois|Indiana|Iowa|Kansas|Kentucky|Louisiana|Maine|Maryland|Massachusetts|Michigan|Minnesota|Mississippi|Missouri|Montana|Nebraska|Nevada|New Hampshire|New Jersey|New Mexico|New York|North Carolina|North Dakota|Ohio|Oklahoma|Oregon|Pennsylvania|Rhode Island|South Carolina|South Dakota|Tennessee|Texas|Utah|Vermont|Virginia|Washington|West Virginia|Wisconsin|Wyoming".split("|"));
const normalize = (value: string) => value.normalize("NFKC").trim().toLowerCase().replace(/\s+/g, " ");
export function destinationKey(city: Destination): string {
  const country = normalize(city.country).replace(/,\s*(u\.s\.a\.?|united states(?: of america)?)$/, ", usa");
  return JSON.stringify([normalize(city.name), country]);
}
export function eligibleDestinations(pool: Destination[], existing: Destination[]): Destination[] {
  const used = new Set(existing.map(destinationKey));
  // Historical USA-only records cannot be confidently assigned to a state.
  const ambiguous = new Set(existing.filter(c => /^(usa|u\.s\.a\.?|united states(?: of america)?)$/.test(normalize(c.country))).map(c => normalize(c.name)));
  return [...new Map(pool.map(c => [destinationKey(c), c])).values()]
    .filter(c => !used.has(destinationKey(c)) && !ambiguous.has(normalize(c.name)));
}
export function parseCensusPlaces(data: unknown): Destination[] {
  if (!Array.isArray(data) || !Array.isArray(data[0])) throw new Error("Invalid Census response");
  const nameIndex = data[0].indexOf("NAME"), populationIndex = data[0].indexOf("B01003_001E");
  if (nameIndex < 0 || populationIndex < 0) throw new Error("Missing Census columns");
  const results: Destination[] = [];
  for (const row of data.slice(1)) {
    if (!Array.isArray(row) || typeof row[nameIndex] !== "string" || !Number.isFinite(Number(row[populationIndex])) || Number(row[populationIndex]) < 10000) continue;
    const match = /^(.+), ([^,]+)$/.exec(row[nameIndex]);
    if (!match || !states.has(match[2])) continue;
    const name = match[1].replace(/ (city|town|village|borough|CDP|municipality)$/i, "").trim();
    if (!name || /\(balance\)/i.test(name)) continue;
    results.push({ name, country: match[2] + ", USA" });
  }
  if (!results.length) throw new Error("Census response contained no eligible US places");
  return results;
}
export async function fetchCensusDestinations(key: string, fetcher: typeof fetch = fetch): Promise<Destination[]> {
  const url = new URL("https://api.census.gov/data/2024/acs/acs5");
  url.search = new URLSearchParams({ get: "NAME,B01003_001E", for: "place:*", in: "state:*", key }).toString();
  // Never log URL or upstream error objects: they may contain the API key.
  const response = await fetcher(url, { signal: AbortSignal.timeout(15000), redirect: "error" });
  if (!response.ok) throw new Error("Census request failed");
  return parseCensusPlaces(await response.json());
}
