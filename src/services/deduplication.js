import { normalizeDomain } from "../lib/utils.js";

export function prospectIdentity(candidate) {
  return {
    googlePlaceId: String(candidate.googlePlaceId || "").trim(),
    domain: normalizeDomain(candidate.domain || candidate.website),
  };
}

export function buildDuplicateFilter(campaignId, candidate) {
  const identity = prospectIdentity(candidate);
  const alternatives = [];
  if (identity.googlePlaceId) alternatives.push({ googlePlaceId: identity.googlePlaceId });
  if (identity.domain) alternatives.push({ domain: identity.domain });
  if (!alternatives.length) return null;
  return { campaignId, $or: alternatives };
}
