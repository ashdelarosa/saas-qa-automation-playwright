import type { Tier } from './users';

// Entitlement matrix: which plan unlocks which feature.
// This single table drives all three entitlement layers:
//   1. UI          - what each tier sees in the app menu
//   2. Direct URL  - what happens when a tier opens the page address directly
//   3. Replay      - whether the server rejects the feature's API call for lower tiers

export const TIERS: Tier[] = ['free', 'plus', 'team'];

export const PLAN_NAMES: Record<Tier, string> = { free: 'Free', plus: 'Plus', team: 'Team' };

export type Feature = {
  label: string; // menu label in the app
  page: string; // page address
  heading: string; // main heading on that page
  minTier: Tier; // lowest plan that includes it
  api?: { method: 'GET' | 'POST'; path: string }; // server call behind the feature, if any
  trigger?: string; // button that fires the API call (none = the page calls it on load)
};

export const features: Feature[] = [
  { label: 'Projects', page: '/app/projects', heading: 'Projects', minTier: 'free' },
  { label: 'Billing', page: '/app/billing', heading: 'Billing', minTier: 'free' },
  {
    label: 'Reports',
    page: '/app/reports',
    heading: 'Reports',
    minTier: 'plus',
    api: { method: 'POST', path: '/api/reports/export' },
    trigger: 'Export CSV',
  },
  {
    label: 'Team',
    page: '/app/team',
    heading: 'Team',
    minTier: 'team',
    api: { method: 'GET', path: '/api/team/members' },
  },
  {
    label: 'API keys',
    page: '/app/api-keys',
    heading: 'API keys',
    minTier: 'team',
    api: { method: 'POST', path: '/api/keys' },
    trigger: 'Create key',
  },
];

const RANK: Record<Tier, number> = { free: 0, plus: 1, team: 2 };

export function hasAccess(tier: Tier, feature: Feature): boolean {
  return RANK[tier] >= RANK[feature.minTier];
}

export function authFile(tier: Tier): string {
  return `playwright/.auth/${tier}.json`;
}
