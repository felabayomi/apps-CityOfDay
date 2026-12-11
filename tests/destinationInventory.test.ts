import assert from "node:assert/strict";
import test from "node:test";
import { destinationKey, eligibleDestinations, parseCensusPlaces, fetchCensusDestinations } from "../server/destinationInventory";

const portlandME = { name: "Portland", country: "Maine, USA" };
const portlandOR = { name: "Portland", country: "Oregon, USA" };

test("same name in different states remains eligible", () => {
  assert.deepEqual(eligibleDestinations([portlandME, portlandOR], [portlandME]), [portlandOR]);
});
test("normalizes casing and whitespace and deduplicates inventory", () => {
  assert.equal(destinationKey({ name: " PORTLAND ", country: " Maine, U.S.A." }), destinationKey(portlandME));
  assert.deepEqual(eligibleDestinations([portlandME, portlandME], []), [portlandME]);
});
test("historical USA-only record blocks ambiguous name", () => {
  assert.deepEqual(eligibleDestinations([portlandME, portlandOR], [{name:"Portland",country:"USA"}]), []);
});
test("Census parser validates population, states and place names", () => {
  assert.deepEqual(parseCensusPlaces([["NAME","B01003_001E"],["Portland city, Maine","68000"],["Tiny town, Maine","100"],["San Juan zona urbana, Puerto Rico","300000"],["Portland city, Oregon","640000"],["Bad city, Maine","NaN"]]), [portlandME,portlandOR]);
});
test("invalid Census response fails closed", () => {
  assert.throws(() => parseCensusPlaces({error:"bad"}));
  assert.throws(() => parseCensusPlaces([["NAME","B01003_001E"]]));
});
test("Census fetch uses fixed HTTPS source and handles HTTP errors", async () => {
  const fake: typeof fetch = async (input, init) => {
    const url = new URL(String(input));
    assert.equal(url.hostname,"api.census.gov");
    assert.equal(url.searchParams.get("for"),"place:*");
    assert.equal(init?.redirect,"error");
    return new Response(JSON.stringify([["NAME","B01003_001E"],["Portland city, Maine","68000"]]));
  };
  assert.deepEqual(await fetchCensusDestinations("test-key",fake),[portlandME]);
  await assert.rejects(fetchCensusDestinations("test-key",async()=>new Response("",{status:503})), /Census request failed/);
});
