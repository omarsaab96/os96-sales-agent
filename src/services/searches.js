export function generateCampaignSearches(campaign) {
  const searches = [];
  for (const city of campaign.targetCities || []) {
    for (const industry of campaign.targetIndustries || []) {
      searches.push(`${industry} ${city}`.replace(/\s+/g, " ").trim());
    }
  }
  return [...new Set(searches.map((query) => query.toLowerCase()))];
}
