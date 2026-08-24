import Campaign from "@/models/Campaign";
import Prospect from "@/models/Prospect";
import { buildDuplicateFilter, prospectIdentity } from "@/services/deduplication";
import { generateCampaignSearches } from "@/services/searches";
import { recordEvent } from "@/services/events";

export class GooglePlacesProvider {
  constructor({ apiKey = process.env.GOOGLE_PLACES_API_KEY, fetchImpl = fetch } = {}) { this.apiKey = apiKey; this.fetch = fetchImpl; }
  async search(query, maxResults = 20) {
    if (!this.apiKey) throw new Error("GOOGLE_PLACES_API_KEY is not configured");
    const response = await this.fetch("https://places.googleapis.com/v1/places:searchText", { method: "POST", headers: { "Content-Type": "application/json", "X-Goog-Api-Key": this.apiKey, "X-Goog-FieldMask": "places.id,places.displayName,places.formattedAddress,places.location,places.rating,places.userRatingCount,places.websiteUri,places.nationalPhoneNumber" }, body: JSON.stringify({ textQuery: query, maxResultCount: Math.min(20, maxResults) }), signal: AbortSignal.timeout(12000) });
    if (!response.ok) throw new Error(`Google Places failed: ${response.status}`);
    return (await response.json()).places || [];
  }
}
export function normalizePlace(place, campaign, query) {
  const website = place.websiteUri || ""; const identity = prospectIdentity({ website, googlePlaceId: place.id });
  return { name: place.displayName?.text || "Unknown business", website, domain: identity.domain, phone: place.nationalPhoneNumber || "", address: place.formattedAddress || "", city: campaign.targetCities.find((city) => query.toLowerCase().includes(city.toLowerCase())) || "", country: campaign.targetCountries[0] || "", latitude: place.location?.latitude, longitude: place.location?.longitude, industry: campaign.targetIndustries.find((industry) => query.toLowerCase().includes(industry.toLowerCase())) || "", googlePlaceId: identity.googlePlaceId, googleRating: place.rating, googleReviewCount: place.userRatingCount, source: "google_places", campaignId: campaign._id, rawDiscoveryData: place };
}
export async function discoverCampaign(campaignId, { provider = new GooglePlacesProvider(), delayMs = 250 } = {}) {
  const campaign = await Campaign.findById(campaignId); if (!campaign) throw new Error("Campaign not found");
  const since = new Date(); since.setHours(0,0,0,0);
  const already = await Prospect.countDocuments({ campaignId, createdAt: { $gte: since } });
  let remaining = Math.max(0, campaign.dailyDiscoveryTarget - already), created = 0, duplicates = 0;
  for (const query of generateCampaignSearches(campaign)) {
    if (remaining <= 0) break;
    const places = await provider.search(query, remaining);
    for (const place of places) {
      if (remaining <= 0) break; const data = normalizePlace(place, campaign, query);
      const filter = buildDuplicateFilter(campaign._id, data);
      if (filter && await Prospect.exists(filter)) { duplicates++; continue; }
      const prospect = await Prospect.create(data); await recordEvent({ prospectId: prospect._id, campaignId, type: "prospect.discovered", metadata: { query } });
      created++; remaining--;
    }
    if (delayMs) await new Promise((resolve) => setTimeout(resolve, delayMs));
  }
  campaign.lastDiscoveryAt = new Date(); await campaign.save(); return { created, duplicates, dailyRemaining: remaining };
}
